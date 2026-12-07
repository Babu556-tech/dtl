import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search, Mic, MicOff, MapPin, Navigation, Clock, ArrowRight,
  Stethoscope, AlertCircle, RefreshCw, ShieldCheck, X, Map as MapIcon
} from 'lucide-react';
import { apiClient } from '../../services/api';
import { MEDICINE_CATEGORIES, BENGALURU_AREAS } from '../../lib/pincodes';
import { getRecentSearches, addRecentSearch, clearRecentSearches } from '../../lib/recentSearches';
import { getTranslatedErrorMessage } from '../../lib/errorMessages';
import { SkeletonList } from '../../components/SkeletonCard';
import type { LocationState } from '../../hooks/useLocationPreference';
import type { LanguageCode } from '../../types/domain';

const MapComponent = lazy(() => import('./MapComponent'));

interface HomePageProps {
  t: Record<string, string>;
  lang: LanguageCode;
  location: LocationState;
  locating: boolean;
  locationError: string;
  onApplyPincode: (pin: string) => Promise<void>;
  onSelectCoordinates?: (lat: number, lng: number, label?: string) => void;
  onDetectGps: () => void;
}

const MATCH_REASON_LABELS: Record<string, string> = {
  exact_brand: 'Exact brand match',
  exact_generic: 'Generic salt match',
  composition: 'Composition match',
  alias: 'Known alias match',
  prefix: 'Prefix match',
  typo: 'Spelling match',
  catalog: 'Catalog item'
};

export default function HomePage({
  t,
  lang,
  location,
  locating,
  locationError,
  onApplyPincode,
  onSelectCoordinates,
  onDetectGps
}: HomePageProps) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlQuery = searchParams.get('q') || '';

  const [inputVal, setInputVal] = useState(urlQuery);
  const [pinInput, setPinInput] = useState(location.pincode || '');
  const [showAreaEditor, setShowAreaEditor] = useState(false);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [dismissedErrorPicker, setDismissedErrorPicker] = useState(false);
  const [draftCoords, setDraftCoords] = useState<{ lat: number; lng: number }>({
    lat: location.lat,
    lng: location.lng
  });

  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [showSuggest, setShowSuggest] = useState(false);

  const [recent, setRecent] = useState<string[]>(() => getRecentSearches());
  const [voiceHeard, setVoiceHeard] = useState('');
  const [voiceNotice, setVoiceNotice] = useState('');
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<any>(null);
  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  const mapPickerOpen = showMapPicker || (Boolean(locationError) && !dismissedErrorPicker);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [payload, setPayload] = useState<any>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {}
      recognitionRef.current = null;
    };
  }, []);

  useEffect(() => {
    setInputVal(urlQuery);
    if (!urlQuery.trim()) {
      setPayload(null);
      setError('');
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError('');
    setShowSuggest(false);

    apiClient.searchMedicines({
      q: urlQuery,
      lat: location.lat,
      lng: location.lng,
      lang
    }).then((res) => {
      if (cancelled) return;
      setPayload(res);
      setRecent(addRecentSearch(urlQuery));
    }).catch((err) => {
      if (cancelled) return;
      setError(getTranslatedErrorMessage(err, t));
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });

    return () => { cancelled = true; };
  }, [urlQuery, location.lat, location.lng, lang, retryNonce]);

  // Debounced autocomplete suggestions
  useEffect(() => {
    const clean = inputVal.trim();
    if (!clean || clean === urlQuery.trim()) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      apiClient.suggest(clean)
        .then((res) => {
          setSuggestions(res?.suggestions || []);
          setShowSuggest(true);
        })
        .catch(() => setSuggestions([]));
    }, 180);
    return () => clearTimeout(timer);
  }, [inputVal, urlQuery]);

  const submitQuery = (qText: string) => {
    const clean = String(qText || '').trim();
    if (!clean) {
      setError('Enter a medicine name, generic salt, or strength to search.');
      return;
    }
    setShowSuggest(false);
    setVoiceHeard('');
    setVoiceNotice('');
    if (clean === urlQuery) {
      setRetryNonce(n => n + 1);
    } else {
      setSearchParams({ q: clean });
    }
  };

  const handleVoiceSearch = () => {
    if (listening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      setListening(false);
      return;
    }

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceNotice('Voice input is not supported in this browser. Please type your search.');
      return;
    }

    try {
      recognitionRef.current?.abort();
    } catch {}

    setVoiceNotice('');
    setVoiceHeard('');
    const rec = new SpeechRec();
    recognitionRef.current = rec;
    rec.lang = lang === 'kn' ? 'kn-IN' : (lang === 'hi' ? 'hi-IN' : 'en-IN');
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    let manualAbort = false;
    rec.onstart = () => setListening(true);
    rec.onresult = (evt: any) => {
      const transcript = String(evt?.results?.[0]?.[0]?.transcript || '').trim();
      setListening(false);
      if (!transcript) {
        setVoiceNotice('No speech was detected. Tap the microphone to try again or type your medicine name.');
        return;
      }
      setVoiceHeard(transcript);
      setInputVal(transcript);
    };
    rec.onerror = (evt: any) => {
      setListening(false);
      const errCode = evt?.error;
      if (errCode === 'aborted' || manualAbort) return;
      if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
        setVoiceNotice('Microphone permission was denied. Allow microphone access in browser settings or type to search.');
      } else if (errCode === 'audio-capture') {
        setVoiceNotice('No active microphone found on this device. Please type your medicine name.');
      } else if (errCode === 'no-speech') {
        setVoiceNotice('No speech detected. Speak clearly near the microphone or type your medicine name.');
      } else if (errCode === 'network') {
        setVoiceNotice('Browser speech recognition service could not connect. Please type your medicine name.');
      } else {
        setVoiceNotice('Could not capture voice cleanly. Please type your medicine name.');
      }
    };
    rec.onend = () => {
      setListening(false);
      if (recognitionRef.current === rec) recognitionRef.current = null;
    };

    try {
      setListening(true);
      rec.start();
    } catch (startErr: any) {
      manualAbort = true;
      setListening(false);
      setVoiceNotice(startErr?.message ? `Could not start voice search (${startErr.message}). Type to search.` : 'Could not start voice search. Type to search.');
    }
  };

  // Group search results cleanly into one distinct card per Medicine ID
  const groupedMedicines = React.useMemo(() => {
    const rows = payload?.results || [];
    const byMed = new Map<string, any>();

    for (const row of rows) {
      const m = row.medicine;
      if (!m?.id) continue;
      if (!byMed.has(m.id)) {
        byMed.set(m.id, {
          medicine: m,
          match_reason: row.match_reason || 'catalog',
          reportingCount: 0,
          reservableCount: 0,
          lowestPrice: null as number | null,
          lowestPerUnit: null as number | null
        });
      }
      const entry = byMed.get(m.id);
      if (row.facility && ['in_stock', 'low'].includes(row.status)) {
        entry.reportingCount++;
        if (row.can_reserve) entry.reservableCount++;
        if (typeof row.unit_price === 'number') {
          if (entry.lowestPrice === null || row.unit_price < entry.lowestPrice) {
            entry.lowestPrice = row.unit_price;
            entry.lowestPerUnit = row.price_per_unit ?? null;
          }
        }
      }
    }
    return [...byMed.values()];
  }, [payload]);

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      {/* Hero / Search Header */}
      <section
        className="card-surface"
        style={{ padding: urlQuery ? '18px 16px' : '24px 18px', background: '#ffffff' }}
      >
        {!urlQuery && (
          <div style={{ marginBottom: '16px' }}>
            <h1 style={{ fontSize: 'clamp(22px, 5vw, 30px)', fontWeight: 800, color: '#0f172a', lineHeight: 1.2, marginBottom: '8px' }}>
              {t.home_headline || 'Find medicines before visiting a pharmacy.'}
            </h1>
            <p style={{ fontSize: '14px', color: '#475569', lineHeight: 1.55 }}>
              {t.home_subhead || 'Check pharmacy-reported stock, verification freshness, prices, and reserve before travelling.'}
            </p>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitQuery(inputVal);
          }}
          style={{ position: 'relative' }}
        >
          <label htmlFor="patient-medicine-search" style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0,0,0,0)' }}>
            Search medicine by brand, generic name, or composition
          </label>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 220px', position: 'relative' }}>
              <input
                id="patient-medicine-search"
                type="search"
                value={inputVal}
                onChange={(e) => {
                  setInputVal(e.target.value);
                  if (!e.target.value.trim() && urlQuery) {
                    setSearchParams({});
                  }
                }}
                onFocus={() => suggestions.length > 0 && setShowSuggest(true)}
                placeholder={t.search_placeholder || 'Type medicine (e.g., Dolo 650, Paracetamol, Metformin)...'}
                autoComplete="off"
                style={{
                  width: '100%',
                  minHeight: '48px',
                  padding: speechSupported ? '10px 44px 10px 14px' : '10px 14px',
                  border: '2px solid #cbd5e1',
                  borderRadius: '12px',
                  fontSize: '16px',
                  background: '#ffffff'
                }}
              />
              {speechSupported && (
                <button
                  type="button"
                  data-testid="voice-search-btn"
                  onClick={handleVoiceSearch}
                  aria-pressed={listening}
                  aria-label={listening ? 'Stop voice search' : 'Voice search medicine'}
                  title={listening ? 'Stop listening' : `Voice search (${lang === 'kn' ? 'ಕನ್ನಡ' : lang === 'hi' ? 'हिन्दी' : 'English'})`}
                  style={{
                    position: 'absolute',
                    right: '6px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    width: '38px',
                    height: '38px',
                    border: listening ? '1px solid #fca5a5' : 'none',
                    borderRadius: '8px',
                    background: listening ? '#fef2f2' : '#f1f5f9',
                    color: listening ? '#b91c1c' : '#334155',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer'
                  }}
                >
                  {listening ? <MicOff size={18} /> : <Mic size={18} />}
                </button>
              )}
            </div>

            <button type="submit" className="btn-primary" style={{ minWidth: '108px', height: '48px' }}>
              <Search size={17} aria-hidden="true" />
              <span>{t.nav_search || 'Search'}</span>
            </button>
          </div>

          {/* Disambiguated Autocomplete Dropdown */}
          {showSuggest && suggestions.length > 0 && (
            <div
              role="listbox"
              aria-label="Medicine suggestions"
              className="card-surface"
              style={{
                position: 'absolute',
                top: '54px',
                left: 0,
                right: 0,
                zIndex: 500,
                boxShadow: '0 12px 24px rgba(15, 23, 42, 0.14)',
                maxHeight: '320px',
                overflowY: 'auto'
              }}
            >
              {suggestions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="option"
                  onClick={() => navigate(`/medicine/${encodeURIComponent(s.id)}`)}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '12px 14px',
                    border: 'none',
                    borderBottom: '1px solid #f1f5f9',
                    background: '#ffffff',
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    minHeight: '48px'
                  }}
                >
                  <span style={{ fontSize: '14px', color: '#0f172a', fontWeight: 600 }}>
                    <strong>{s.brand_name}</strong> — {s.generic_name} — {s.strength} — {s.form}
                  </span>
                  <span className={`pill ${s.is_generic ? 'pill-teal' : 'pill-slate'}`} style={{ flexShrink: 0 }}>
                    {s.is_generic ? 'Generic' : 'Brand'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </form>

        {!speechSupported && (
          <p data-testid="voice-unsupported-note" style={{ marginTop: '6px', fontSize: '12px', color: '#475569' }}>
            Voice search is unavailable in this browser; text search is ready above.
          </p>
        )}

        {listening && (
          <div
            role="status"
            data-testid="voice-listening-status"
            style={{
              marginTop: '10px',
              padding: '10px 12px',
              borderRadius: '10px',
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#991b1b',
              fontSize: '13px',
              fontWeight: 700,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <span>Listening ({lang === 'kn' ? 'ಕನ್ನಡ' : lang === 'hi' ? 'हिन्दी' : 'English'})... speak medicine name</span>
            <button type="button" onClick={handleVoiceSearch} className="btn-secondary" style={{ minHeight: '34px', padding: '4px 10px', fontSize: '12px' }}>
              Stop
            </button>
          </div>
        )}

        {voiceNotice && (
          <p role="alert" data-testid="voice-error-banner" style={{ marginTop: '8px', fontSize: '13px', color: '#92400e', fontWeight: 600 }}>
            {voiceNotice}
          </p>
        )}

        {/* Explicit Voice Transcript Confirmation */}
        {voiceHeard && (
          <div
            data-testid="voice-confirm-banner"
            style={{
              marginTop: '12px',
              padding: '12px',
              borderRadius: '12px',
              background: '#f0fdfa',
              border: '1px solid #99f6e4',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px'
            }}
          >
            <span style={{ fontSize: '14px', fontWeight: 700, color: '#0f766e' }}>
              {t.voice_heard_prefix || 'We heard:'} &ldquo;{voiceHeard}&rdquo; (edit above if needed)
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" onClick={() => submitQuery(inputVal || voiceHeard)} className="btn-primary" style={{ padding: '8px 14px' }}>
                {t.voice_confirm_search || 'Search this'}
              </button>
              <button type="button" onClick={() => { setVoiceHeard(''); setInputVal(''); }} className="btn-secondary">
                {t.voice_discard || 'Clear'}
              </button>
            </div>
          </div>
        )}

        {/* Compact Optional Location Bar */}
        <div style={{ marginTop: '12px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: '#475569', flexWrap: 'wrap' }}>
            <MapPin size={15} color="#0f766e" aria-hidden="true" />
            <span>
              {t.area_optional_label || 'Area'}: <strong style={{ color: '#0f172a' }}>{location.label}</strong>
            </span>
            {!location.isDefault && (
              <span className="pill pill-green" style={{ fontSize: '11px', padding: '2px 8px' }}>
                {location.pincode ? `PIN ${location.pincode}` : location.label === 'Selected on map' ? 'Map active' : 'GPS active'}
              </span>
            )}
            {!location.isDefault && (
              <button
                type="button"
                onClick={() => { setPinInput(''); onApplyPincode(''); }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#0f766e',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  textDecoration: 'underline',
                  padding: '2px 4px'
                }}
              >
                Reset
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => { setDismissedErrorPicker(false); onDetectGps(); }}
              disabled={locating}
              className="btn-secondary"
              style={{ minHeight: '36px', fontSize: '12px', padding: '6px 10px' }}
            >
              <Navigation size={13} aria-hidden="true" />
              <span>{locating ? 'Locating...' : (t.use_gps_btn || 'Use GPS')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftCoords({ lat: location.lat, lng: location.lng });
                if (mapPickerOpen) {
                  setShowMapPicker(false);
                  setDismissedErrorPicker(true);
                } else {
                  setShowMapPicker(true);
                  setDismissedErrorPicker(false);
                }
              }}
              className="btn-secondary"
              style={{ minHeight: '36px', fontSize: '12px', padding: '6px 10px' }}
            >
              <MapIcon size={13} aria-hidden="true" />
              <span>{mapPickerOpen ? 'Hide map' : 'Pick on map'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAreaEditor(v => !v)}
              className="btn-secondary"
              style={{ minHeight: '36px', fontSize: '12px', padding: '6px 10px' }}
            >
              <span>{location.pincode ? `PIN ${location.pincode}` : 'Enter PIN code'}</span>
            </button>
          </div>
        </div>

        {(showAreaEditor || Boolean(locationError)) && (
          <div style={{ marginTop: '10px', display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <input
              type="text"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder={t.pincode_placeholder || 'Enter PIN code (e.g. 560011)'}
              aria-label="Enter PIN code or locality"
              style={{ flex: '1 1 180px', minHeight: '44px', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '10px' }}
            />
            <button
              type="button"
              onClick={() => { onApplyPincode(pinInput); setShowAreaEditor(false); setShowMapPicker(false); setDismissedErrorPicker(true); }}
              className="btn-primary"
            >
              {t.pincode_apply || 'Set Area'}
            </button>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', width: '100%' }}>
              {Object.values(BENGALURU_AREAS).slice(0, 4).map((a) => (
                <button
                  key={a.pincode}
                  type="button"
                  onClick={() => {
                    setPinInput(a.pincode);
                    setDraftCoords({ lat: a.latitude, lng: a.longitude });
                    onApplyPincode(a.pincode);
                    setShowAreaEditor(false);
                    setShowMapPicker(false);
                    setDismissedErrorPicker(true);
                  }}
                  className="pill pill-slate"
                  style={{ cursor: 'pointer', minHeight: '32px' }}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {locationError && (
          <p role="alert" style={{ marginTop: '8px', fontSize: '13px', color: '#92400e', fontWeight: 600 }}>
            {locationError}
          </p>
        )}

        {mapPickerOpen && (
          <div
            data-testid="location-map-picker"
            style={{
              marginTop: '12px',
              padding: '12px',
              borderRadius: '12px',
              background: '#f8fafc',
              border: '1px solid #cbd5e1',
              display: 'grid',
              gap: '10px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>
                  Tap on the map or drag the blue pin to set your current location
                </div>
                <div style={{ fontSize: '12px', color: '#475569' }}>
                  Coordinates: <strong>{draftCoords.lat.toFixed(4)}, {draftCoords.lng.toFixed(4)}</strong>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => {
                    if (onSelectCoordinates) {
                      onSelectCoordinates(draftCoords.lat, draftCoords.lng, 'Selected on map');
                    }
                    setShowMapPicker(false);
                    setShowAreaEditor(false);
                    setDismissedErrorPicker(true);
                  }}
                  className="btn-primary"
                  style={{ minHeight: '38px', fontSize: '13px', padding: '6px 14px' }}
                >
                  Use this location
                </button>
                <button
                  type="button"
                  onClick={() => { setShowMapPicker(false); setDismissedErrorPicker(true); }}
                  className="btn-secondary"
                  style={{ minHeight: '38px', fontSize: '13px', padding: '6px 12px' }}
                >
                  Close
                </button>
              </div>
            </div>

            <Suspense fallback={<div style={{ padding: '28px', textAlign: 'center', color: '#475569' }}>Loading interactive map...</div>}>
              <MapComponent
                pickerMode
                pickedLocation={draftCoords}
                onPickLocation={(coords: { lat: number; lng: number }) => setDraftCoords(coords)}
                height="260px"
              />
            </Suspense>
          </div>
        )}
      </section>

      {/* Initial Calm Discovery Screen: Recent Searches + 6 Neutral Categories */}
      {!urlQuery && (
        <>
          {recent.length > 0 && (
            <section aria-label="Recent searches">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                <h2 style={{ fontSize: '14px', fontWeight: 700, color: '#334155', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Clock size={14} aria-hidden="true" /> {t.recent_searches_label || 'Recent searches'}
                </h2>
                <button
                  type="button"
                  onClick={() => setRecent(clearRecentSearches())}
                  style={{ background: 'none', border: 'none', color: '#475569', fontSize: '12px', fontWeight: 600, cursor: 'pointer', padding: '4px 8px' }}
                >
                  Clear
                </button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {recent.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => submitQuery(term)}
                    className="btn-secondary"
                    style={{ minHeight: '40px', borderRadius: '9999px', padding: '6px 14px', fontSize: '13px' }}
                  >
                    {term}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section aria-label="Medicine Categories">
            <h2 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a', marginBottom: '4px' }}>
              {t.categories_label || 'Browse medicine categories'}
            </h2>
            <p style={{ fontSize: '12px', color: '#475569', marginBottom: '12px' }}>
              {t.categories_disclaimer || 'Categories browse medicines by type and are not medical advice.'}
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(156px, 1fr))', gap: '10px' }}>
              {MEDICINE_CATEGORIES.map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => submitQuery(cat.query)}
                  className="card-surface"
                  style={{
                    padding: '14px',
                    textAlign: 'left',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    minHeight: '56px',
                    fontWeight: 700,
                    fontSize: '14px',
                    color: '#0f172a'
                  }}
                >
                  <span>{(cat as any)[lang] || cat.en}</span>
                  <ArrowRight size={15} color="#0f766e" aria-hidden="true" />
                </button>
              ))}
            </div>
          </section>
        </>
      )}

      {/* Search Results / Loading / Error / Symptom / Empty States */}
      {error && (
        <div role="alert" className="card-surface" style={{ padding: '16px', borderColor: '#fecaca', background: '#fef2f2', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#991b1b', fontSize: '14px', fontWeight: 600 }}>
            <AlertCircle size={18} aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => submitQuery(urlQuery || inputVal)} className="btn-secondary">
            <RefreshCw size={14} aria-hidden="true" /> Retry
          </button>
        </div>
      )}

      {loading && <SkeletonList count={3} />}

      {/* Symptom Query Neutral Guardrail */}
      {!loading && payload?.meta?.is_symptom_intent && (
        <section data-testid="ask-pharmacist-panel" className="card-surface" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
            <Stethoscope size={24} color="#0f766e" aria-hidden="true" />
            <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
              {t.ask_pharmacist_title || 'Ask your pharmacist'}
            </h2>
          </div>
          <p style={{ fontSize: '14px', color: '#334155', lineHeight: 1.6, marginBottom: '14px' }}>
            Swasthya does not recommend medicines from symptoms. Ask a licensed pharmacist or doctor, or browse a medicine category below if you already know what was prescribed.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(156px, 1fr))', gap: '10px' }}>
            {MEDICINE_CATEGORIES.map((cat) => (
              <button
                key={cat.key}
                type="button"
                onClick={() => submitQuery(cat.query)}
                className="btn-secondary"
                style={{ justifyContent: 'space-between' }}
              >
                <span>{(cat as any)[lang] || cat.en}</span>
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Strict No-Results Flow */}
      {!loading && payload?.no_results && (
        <section data-testid="no-results-panel" className="card-surface" style={{ padding: '20px' }}>
          <h2 style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>
            {t.not_in_catalog_title || 'This medicine is not in our current catalog.'}
          </h2>
          <p style={{ fontSize: '14px', color: '#475569', marginBottom: '14px' }}>
            Check the spelling on your medicine strip or prescription, or try searching by its generic salt name.
          </p>
          {payload.no_results.spelling_suggestions?.length > 0 && (
            <div style={{ marginBottom: '12px' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>Did you mean:</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {payload.no_results.spelling_suggestions.map((m: any) => (
                  <Link key={m.id} to={`/medicine/${encodeURIComponent(m.id)}`} className="btn-secondary">
                    {m.brand_name} ({m.strength})
                  </Link>
                ))}
              </div>
            </div>
          )}
          <button type="button" onClick={() => setSearchParams({})} className="btn-primary">
            <X size={15} aria-hidden="true" /> Clear search &amp; browse categories
          </button>
        </section>
      )}

      {/* Grouped Medicine Result Cards */}
      {!loading && urlQuery && !payload?.meta?.is_symptom_intent && !payload?.no_results && groupedMedicines.length > 0 && (
        <section aria-label="Matching Medicines" style={{ display: 'grid', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <h2 style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
              {groupedMedicines.length} medicine{groupedMedicines.length === 1 ? '' : 's'} matching &ldquo;{urlQuery}&rdquo;
            </h2>
            <button type="button" onClick={() => setSearchParams({})} style={{ background: 'none', border: 'none', color: '#0f766e', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}>
              Reset search
            </button>
          </div>

          {groupedMedicines.map((item) => {
            const med = item.medicine;
            return (
              <Link
                key={med.id}
                to={`/medicine/${encodeURIComponent(med.id)}`}
                data-testid="medicine-search-card"
                className="card-surface"
                style={{
                  padding: '16px',
                  textDecoration: 'none',
                  color: 'inherit',
                  display: 'grid',
                  gap: '10px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <h3 style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>{med.brand_name}</h3>
                      <span className={`pill ${med.is_generic ? 'pill-teal' : 'pill-slate'}`}>
                        {med.is_generic ? 'Generic' : 'Brand'}
                      </span>
                      <span className={`pill ${med.requires_prescription ? 'pill-amber' : 'pill-green'}`}>
                        {med.requires_prescription ? 'Rx Required' : 'OTC'}
                      </span>
                    </div>
                    <p style={{ fontSize: '13px', color: '#334155', marginTop: '4px', fontWeight: 500 }}>
                      {med.composition} · {med.strength} · {med.form} · {med.pack_size}
                    </p>
                  </div>

                  <span className="pill pill-slate" style={{ fontSize: '11px' }}>
                    {MATCH_REASON_LABELS[item.match_reason] || 'Match'}
                  </span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', paddingTop: '8px', borderTop: '1px solid #f1f5f9' }}>
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap', fontSize: '13px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontWeight: 700, color: item.reportingCount > 0 ? '#0f766e' : '#475569' }}>
                      <ShieldCheck size={15} aria-hidden="true" />
                      {item.reportingCount > 0
                        ? `${item.reportingCount} ${item.reportingCount === 1 ? 'pharmacy reports stock' : 'pharmacies report stock'}`
                        : 'Check pharmacies for stock status'}
                    </span>
                    {item.lowestPrice !== null && (
                      <span style={{ color: '#0f172a', fontWeight: 700 }}>
                        From &#8377;{item.lowestPrice} / {med.pack_size}
                        {item.lowestPerUnit !== null ? ` (\u2248 \u20B9${item.lowestPerUnit}/unit)` : ''}
                      </span>
                    )}
                  </div>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 700, color: '#0f766e', fontSize: '13px' }}>
                    <span>Compare pharmacies</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </span>
                </div>
              </Link>
            );
          })}
        </section>
      )}
    </div>
  );
}

