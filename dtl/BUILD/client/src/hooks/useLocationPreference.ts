import { useState, useEffect, useCallback } from 'react';
import { BENGALURU_AREAS } from '../lib/pincodes';
import { apiClient } from '../services/api';

const STORAGE_KEY = 'swasthya_area_pref';

export interface LocationState {
  lat: number;
  lng: number;
  label: string;
  pincode: string;
  isDefault: boolean;
}

const DEFAULT_LOC: LocationState = {
  lat: 12.9298,
  lng: 77.5838,
  label: 'Bengaluru',
  pincode: '',
  isDefault: true
};

export function useLocationPreference() {
  const [location, setLocation] = useState<LocationState>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (raw && typeof raw.lat === 'number' && typeof raw.lng === 'number') return raw;
    } catch {}
    return DEFAULT_LOC;
  });
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');

  const persist = (next: LocationState) => {
    setLocation(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
  };

  const applyPincodeOrArea = async (input: string) => {
    const clean = String(input || '').trim();
    if (!clean) {
      persist(DEFAULT_LOC);
      setLocationError('');
      return;
    }
    const preset = BENGALURU_AREAS[clean];
    if (preset) {
      persist({
        lat: preset.latitude,
        lng: preset.longitude,
        label: preset.label,
        pincode: preset.pincode,
        isDefault: false
      });
      setLocationError('');
      return;
    }
    setLocating(true);
    setLocationError('');
    try {
      const res = await apiClient.geocode(clean);
      persist({
        lat: res.latitude,
        lng: res.longitude,
        label: res.display_name ? String(res.display_name).split(',')[0] : clean,
        pincode: /^\d{6}$/.test(clean) ? clean : '',
        isDefault: false
      });
    } catch {
      setLocationError('Could not locate that PIN code or area. Showing default Bengaluru results.');
    } finally {
      setLocating(false);
    }
  };

  const setManualCoordinates = useCallback((lat: number, lng: number, label = 'Selected on map') => {
    persist({
      lat: Number(lat.toFixed(4)),
      lng: Number(lng.toFixed(4)),
      label,
      pincode: '',
      isDefault: false
    });
    setLocationError('');
    setLocating(false);
  }, []);

  const detectGps = useCallback(async () => {
    if (!navigator.geolocation) {
      setLocationError('GPS is unavailable in this browser. Pick your location on the map or enter a PIN code above.');
      return;
    }
    setLocating(true);
    setLocationError('');

    const savePosition = (pos: GeolocationPosition) => {
      persist({
        lat: Number(pos.coords.latitude.toFixed(4)),
        lng: Number(pos.coords.longitude.toFixed(4)),
        label: 'Current location',
        pincode: '',
        isDefault: false
      });
      setLocationError('');
      setLocating(false);
    };

    const getPos = (options: PositionOptions) =>
      new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, options);
      });

    const watchOnce = (timeoutMs = 4000) =>
      new Promise<GeolocationPosition>((resolve, reject) => {
        let settled = false;
        let watchId: number | null = null;
        const cleanup = () => {
          window.clearTimeout(timer);
          if (watchId !== null) navigator.geolocation.clearWatch(watchId);
        };
        const timer = window.setTimeout(() => {
          if (settled) return;
          settled = true;
          cleanup();
          reject({ code: 3, message: 'Timeout expired waiting for location fix' });
        }, timeoutMs);
        watchId = navigator.geolocation.watchPosition(
          (pos) => {
            if (settled) return;
            settled = true;
            queueMicrotask(cleanup);
            resolve(pos);
          },
          (err) => {
            if (settled) return;
            settled = true;
            queueMicrotask(cleanup);
            reject(err);
          },
          { enableHighAccuracy: true, maximumAge: 0 }
        );
      });

    let lastErr: any = null;
    const attempts: Array<() => Promise<GeolocationPosition>> = [
      () => getPos({ enableHighAccuracy: false, timeout: 4000, maximumAge: 300000 }),
      () => getPos({ enableHighAccuracy: true, timeout: 7000, maximumAge: 0 }),
      () => watchOnce(4000)
    ];

    for (const attempt of attempts) {
      try {
        const pos = await attempt();
        savePosition(pos);
        return;
      } catch (err: any) {
        lastErr = err;
        if (err?.code === 1) break;
      }
    }

    setLocating(false);
    if (lastErr?.code === 1) {
      try {
        const perm = await navigator.permissions?.query({ name: 'geolocation' as PermissionName });
        if (perm?.state === 'granted') {
          setLocationError('Browser location is enabled, but Windows returned no coordinates. Pick your spot on the map below or enter a PIN code.');
          return;
        }
      } catch {}
      setLocationError('Location permission blocked in browser. Allow location, pick your spot on the map below, or enter a PIN code.');
      return;
    }

    const detail = lastErr?.message ? ` (${lastErr.message})` : '';
    setLocationError(
      `Device GPS did not return coordinates${detail}. Select your exact spot on the map below or pick a PIN code.`
    );
  }, []);

  // If browser location permission is switched to "granted" while on the page, auto-retry once
  useEffect(() => {
    if (!locationError || !navigator.permissions?.query) return;
    let cancelled = false;
    let statusObj: PermissionStatus | null = null;
    const onPermChange = () => {
      if (!cancelled && statusObj?.state === 'granted') {
        detectGps();
      }
    };
    navigator.permissions.query({ name: 'geolocation' as PermissionName })
      .then((perm) => {
        if (cancelled) return;
        statusObj = perm;
        perm.addEventListener('change', onPermChange);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      statusObj?.removeEventListener('change', onPermChange);
    };
  }, [locationError, detectGps]);

  return { location, locating, locationError, applyPincodeOrArea, setManualCoordinates, detectGps };
}

