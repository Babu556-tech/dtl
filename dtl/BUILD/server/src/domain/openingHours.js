const { DEFAULT_TIMEZONE } = require('../config/constants');

const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/**
 * Extract local calendar parts in the target IANA timezone (default Asia/Kolkata).
 */
function getZonedDateParts(now = new Date(), timeZone = DEFAULT_TIMEZONE) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
  const parts = formatter.formatToParts(now);
  const map = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  const weekdayMap = { Sun: 'sun', Mon: 'mon', Tue: 'tue', Wed: 'wed', Thu: 'thu', Fri: 'fri', Sat: 'sat' };
  const hour = Number(map.hour === '24' ? 0 : map.hour);
  const minute = Number(map.minute);
  const second = Number(map.second);
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    weekdayKey: weekdayMap[map.weekday] || WEEKDAYS[now.getUTCDay()],
    minutesOfDay: hour * 60 + minute,
    second
  };
}

function parseHHMM(str) {
  if (!str || typeof str !== 'string') return null;
  const match = str.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

/**
 * Normalize legacy `hours` or explicit `opening_hours` into canonical structured weekly schedule.
 */
function normalizeOpeningHours(facilityOrHours) {
  if (facilityOrHours && facilityOrHours.opening_hours && typeof facilityOrHours.opening_hours === 'object') {
    const oh = facilityOrHours.opening_hours;
    const is24x7 = Boolean(oh.is_24x7);
    const out = { timezone: oh.timezone || DEFAULT_TIMEZONE, is_24x7: is24x7 };
    for (const day of WEEKDAYS) {
      const d = oh[day];
      if (is24x7) {
        out[day] = { open: '00:00', close: '23:59', closed: false };
      } else if (d && typeof d === 'object') {
        out[day] = {
          open: parseHHMM(d.open) !== null ? d.open : '09:00',
          close: parseHHMM(d.close) !== null ? d.close : '21:00',
          closed: Boolean(d.closed)
        };
      } else {
        out[day] = day === 'sun'
          ? { open: '10:00', close: '14:00', closed: false }
          : { open: '09:00', close: '21:00', closed: false };
      }
    }
    return out;
  }

  // Fallback mapping from legacy `hours` object
  const rawHours = facilityOrHours?.hours || facilityOrHours || {};
  const strBlob = JSON.stringify(rawHours).toLowerCase();
  const is24x7 = strBlob.includes('24 hour') || strBlob.includes('24x7') || strBlob.includes('round-the-clock');
  const out = { timezone: DEFAULT_TIMEZONE, is_24x7: is24x7 };

  for (const day of WEEKDAYS) {
    if (is24x7) {
      out[day] = { open: '00:00', close: '23:59', closed: false };
    } else if (day === 'sun') {
      if (String(rawHours.sun || '').toLowerCase().includes('closed')) {
        out[day] = { open: '00:00', close: '00:00', closed: true };
      } else if (String(rawHours.sun || '').toLowerCase().includes('emergency')) {
        out[day] = { open: '09:00', close: '13:00', closed: false };
      } else {
        out[day] = { open: '09:00', close: '14:00', closed: false };
      }
    } else {
      out[day] = { open: '09:00', close: '21:00', closed: false };
    }
  }
  return out;
}

/**
 * Evaluate whether a facility is currently open and compute today's exact closing timestamp in UTC.
 * Currently uses fixed +05:30 offset cleanly when timezone === 'Asia/Kolkata' (India observes no DST).
 */
function evaluateOpeningHours(facility, now = new Date()) {
  const schedule = normalizeOpeningHours(facility);
  const tz = schedule.timezone || DEFAULT_TIMEZONE;

  if (schedule.is_24x7) {
    return {
      isOpen: true,
      is24x7: true,
      timezone: tz,
      closingAt: null,
      minutesToClose: null,
      todayHoursLabel: 'Open 24×7',
      schedule
    };
  }

  const zoned = getZonedDateParts(now, tz);
  const todayRule = schedule[zoned.weekdayKey];
  if (!todayRule || todayRule.closed) {
    return {
      isOpen: false,
      is24x7: false,
      timezone: tz,
      closingAt: null,
      minutesToClose: 0,
      todayHoursLabel: 'Closed today',
      schedule
    };
  }

  const openMin = parseHHMM(todayRule.open);
  const closeMin = parseHHMM(todayRule.close);
  if (openMin === null || closeMin === null) {
    return {
      isOpen: true,
      is24x7: false,
      timezone: tz,
      closingAt: null,
      minutesToClose: null,
      todayHoursLabel: 'Hours unavailable',
      schedule
    };
  }

  const currentMin = zoned.minutesOfDay;
  // Support normal same-day windows (e.g. 09:00 - 21:00) and overnight windows (e.g. 20:00 - 02:00)
  let isOpen = false;
  let minutesToClose = 0;

  if (closeMin > openMin) {
    isOpen = currentMin >= openMin && currentMin < closeMin;
    minutesToClose = closeMin - currentMin;
  } else if (closeMin < openMin) {
    isOpen = currentMin >= openMin || currentMin < closeMin;
    minutesToClose = currentMin >= openMin ? (1440 - currentMin + closeMin) : (closeMin - currentMin);
  }

  // Exact Date timestamp when pharmacy closes today
  const msRemainingExact = Math.max(0, (minutesToClose * 60 - zoned.second) * 1000);
  const closingAt = isOpen ? new Date(now.getTime() + msRemainingExact) : null;

  return {
    isOpen,
    is24x7: false,
    timezone: tz,
    closingAt,
    minutesToClose: isOpen ? minutesToClose : 0,
    todayHoursLabel: `${todayRule.open} – ${todayRule.close}`,
    schedule
  };
}

function validateOpeningHoursInput(input) {
  if (!input || typeof input !== 'object') {
    return { valid: false, message: 'opening_hours object is required' };
  }
  if (input.is_24x7 === true) {
    return { valid: true, normalized: normalizeOpeningHours({ opening_hours: input }) };
  }
  for (const day of WEEKDAYS) {
    const rule = input[day];
    if (!rule || typeof rule !== 'object') {
      return { valid: false, message: `Missing schedule for ${day}` };
    }
    if (!rule.closed) {
      const openM = parseHHMM(rule.open);
      const closeM = parseHHMM(rule.close);
      if (openM === null || closeM === null || openM === closeM) {
        return { valid: false, message: `Invalid open/close HH:MM times for ${day}` };
      }
    }
  }
  return { valid: true, normalized: normalizeOpeningHours({ opening_hours: input }) };
}

module.exports = {
  WEEKDAYS,
  getZonedDateParts,
  parseHHMM,
  normalizeOpeningHours,
  evaluateOpeningHours,
  validateOpeningHoursInput
};

