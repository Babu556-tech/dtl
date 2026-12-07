import React, { useState, useEffect, Suspense, lazy } from 'react';
import { apiClient } from '../services/api';
import { getTranslatedErrorMessage } from '../utils/errorMessages';
import AlternativesModal from '../components/AlternativesModal';
import ReservationModal from '../components/ReservationModal';
import FeedbackModal from '../components/FeedbackModal';
import ReportModal from '../components/ReportModal';
import CompareModal from '../components/CompareModal';
import {
  Search, Mic, MicOff, MapPin, Navigation, Phone, Clock,
  ShieldCheck, AlertCircle, Sparkles, RefreshCw, CheckCircle2,
  AlertTriangle, Pill, Ticket, Map as MapIcon, ArrowRight,
  Microscope, Building2, ThumbsUp, AlertOctagon, Scale, XCircle, Stethoscope
} from 'lucide-react';

const MapComponent = lazy(() => import('../components/MapComponent'));
const ENABLE_DIAGNOSTICS = import.meta.env.VITE_ENABLE_DIAGNOSTICS === 'true';

const BENGALURU_PINCODES = {
  '560011': { latitude: 12.9298, longitude: 77.5838, label: 'Jayanagar (560011)' },
  '560029': { latitude: 12.9165, longitude: 77.6101, label: 'BTM Layout (560029)' },
  '560002': { latitude: 12.9634, longitude: 77.5752, label: 'Kalasipalya (560002)' },
  '560003': { latitude: 12.9982, longitude: 77.5714, label: 'Malleshwaram (560003)' },
  '560056': { latitude: 12.9493, longitude: 77.5064, label: 'Gnana Bharathi (560056)' },
  '560059': { latitude: 12.9495, longitude: 77.5171, label: 'RVCE Mysore Rd (560059)' },
  '560001': { latitude: 12.9716, longitude: 77.5946, label: 'Bengaluru GPO (560001)' }
};

function getMatchReasonLabel(reason) {
  switch (reason) {
    case 'exact_brand': return 'Exact Brand Match';
    case 'exact_generic': return 'Exact Generic Match';
    case 'composition': return 'Composition Match';
    case 'alias': return 'Known Name Match';
    case 'strength_form': return 'Strength / Form Match';
    case 'suggested_spelling': return 'Suggested Spelling';
    default: return null;
  }
}

export default function PatientView({
  t,
  currentLang,
  user,
  onLoginClick,
  onNavigateFacility,
  initialQuery = '',
  initialTab = 'medicines'
}) {
  const [searchMode, setSearchMode] = useState(initialTab || 'medicines');
  const [searchQuery, setSearchQuery] = useState(initialQuery || '');
  const [selectedMedicineId, setSelectedMedicineId] = useState(null);
  const [sortMode, setSortMode] = useState('freshest'); // 'freshest' | 'nearest' | 'cheapest'
  const [facilityType, setFacilityType] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);

  const [results, setResults] = useState([]);
  const [searchMeta, setSearchMeta] = useState({});
  const [symptomCategory, setSymptomCategory] = useState(null);
  const [noResultsInfo, setNoResultsInfo] = useState(null);
  const [serviceResults, setServiceResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState(null);

  const [userLocation, setUserLocation] = useState({ latitude: 12.9298, longitude: 77.5838 });
  const [locationKey, setLocationKey] = useState('default');
  const [customLocationLabel, setCustomLocationLabel] = useState('');
  const [pincodeInput, setPincodeInput] = useState('');
  const [pincodeLoading, setPincodeLoading] = useState(false);
  const [showMap, setShowMap] = useState(false);

  const [suggestions, setSuggestions] = useState([]);
  const [isListening, setIsListening] = useState(false);
  const [pendingVoiceText, setPendingVoiceText] = useState('');

  // Side-by-side comparison (up to 3 pharmacies)
  const [compareItems, setCompareItems] = useState([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  // Modals
  const [activeReservationItem, setActiveReservationItem] = useState(null);
  const [activeAlternativesMed, setActiveAlternativesMed] = useState(null);
  const [activeFeedbackItem, setActiveFeedbackItem] = useState(null);
  const [activeReportItem, setActiveReportItem] = useState(null);

  const executeSearch = async (
    query,
    loc = userLocation,
    mode = searchMode,
    type = facilityType,
    stockOnly = inStockOnly,
    sort = sortMode,
    medId = null
  ) => {
    setLoading(true);
    setSearchError(null);
    setSymptomCategory(null);
    setNoResultsInfo(null);
    try {
      if (mode === 'medicines') {
        const params = {
          lat: loc.latitude,
          lng: loc.longitude,
          sort,
          lang: currentLang || 'en',
          ...(query ? { q: query.trim() } : {}),
          ...(medId ? { medicine_id: medId } : {}),
          ...(type ? { type } : {}),
          ...(stockOnly ? { in_stock_only: 'true' } : {})
        };
        const data = await apiClient.searchMedicines(params);
        setSearchMeta(data.meta || {});
        setSymptomCategory(data.symptom_category || null);
        setNoResultsInfo(data.no_results || null);
        setResults(data.results || []);
      } else {
        const params = {
          lat: loc.latitude,
          lng: loc.longitude,
          ...(query ? { q: query.trim() } : {})
        };
        const data = await apiClient.searchServices(params);
        setServiceResults(data.results || []);
      }
    } catch (err) {
      setSearchError(getTranslatedErrorMessage(err, t));
      setResults([]);
      setServiceResults([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const defaultLoc = { latitude: 12.9298, longitude: 77.5838 };
    setUserLocation(defaultLoc);
    setLocationKey('default');
    executeSearch(initialQuery || '', defaultLoc, searchMode, facilityType, inStockOnly, sortMode, null);
    // Optional GPS detection if available & permitted, without blocking search
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const loc = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
          setUserLocation(loc);
          setLocationKey('gps');
        },
        () => {},
        { timeout: 3000, enableHighAccuracy: false }
      );
    }
  }, [initialQuery, searchMode]);

  // Autocomplete
  useEffect(() => {
    if (!searchQuery.trim() || searchQuery.length < 2 || searchMode !== 'medicines') {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      apiClient.suggest(searchQuery.trim())
        .then(res => setSuggestions(res.suggestions || []))
        .catch(() => {});
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery, searchMode]);

  const handleApplyPincode = async (e) => {
    if (e) e.preventDefault();
    const cleanPin = pincodeInput.trim();
    if (!/^\d{6}$/.test(cleanPin)) return;
    if (BENGALURU_PINCODES[cleanPin]) {
      const preset = BENGALURU_PINCODES[cleanPin];
      const loc = { latitude: preset.latitude, longitude: preset.longitude };
      setUserLocation(loc);
      setLocationKey('pin');
      setCustomLocationLabel(preset.label);
      executeSearch(searchQuery, loc, searchMode, facilityType, inStockOnly, sortMode, selectedMedicineId);
      return;
    }
    setPincodeLoading(true);
    try {
      const geo = await apiClient.geocode(`${cleanPin}, Karnataka, India`);
      if (geo?.latitude && geo?.longitude) {
        const loc = { latitude: geo.latitude, longitude: geo.longitude };
        setUserLocation(loc);
        setLocationKey('pin');
        setCustomLocationLabel(`PIN ${cleanPin}`);
        executeSearch(searchQuery, loc, searchMode, facilityType, inStockOnly, sortMode, selectedMedicineId);
      }
    } catch {
      // ignore fallback
    } finally {
      setPincodeLoading(false);
    }
  };

  // Voice Search: always pause with "We heard: ..." confirmation before searching
  const handleVoiceSearch = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      alert(t?.voice_not_supported || 'Voice search is not supported in this browser. Please type your search.');
      return;
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.lang = currentLang === 'kn' ? 'kn-IN' : currentLang === 'hi' ? 'hi-IN' : 'en-IN';
    recognition.interimResults = false;
    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);
    recognition.onresult = (event) => {
      const text = event.results[0][0].transcript;
      setPendingVoiceText(text);
    };
    recognition.start();
  };

  const confirmVoiceSearch = () => {
    const clean = pendingVoiceText.trim();
    if (!clean) return;
    setSearchQuery(clean);
    setPendingVoiceText('');
    setSelectedMedicineId(null);
    executeSearch(clean, userLocation, searchMode, facilityType, inStockOnly, sortMode, null);
  };

  const handleSortChange = (nextSort) => {
    setSortMode(nextSort);
    executeSearch(searchQuery, userLocation, searchMode, facilityType, inStockOnly, nextSort, selectedMedicineId);
  };

  const handleFilterChange = (newType, newStock) => {
    setFacilityType(newType);
    setInStockOnly(newStock);
    executeSearch(searchQuery, userLocation, searchMode, newType, newStock, sortMode, selectedMedicineId);
  };

  const handleSelectStrength = (opt) => {
    setSelectedMedicineId(opt.medicine_id);
    setSearchQuery(opt.brand_name);
    apiClient.logSearchSelection(searchQuery, opt.medicine_id, currentLang).catch(() => {});
    executeSearch(opt.brand_name, userLocation, 'medicines', facilityType, inStockOnly, sortMode, opt.medicine_id);
  };

  const toggleCompare = (resItem) => {
    const key = resItem.inventory_id || `${resItem.facility?.id}-${resItem.medicine?.id}`;
    setCompareItems(prev => {
      const exists = prev.some(p => (p.inventory_id || `${p.facility?.id}-${p.medicine?.id}`) === key);
      if (exists) {
        return prev.filter(p => (p.inventory_id || `${p.facility?.id}-${p.medicine?.id}`) !== key);
      }
      if (prev.length >= 3) return prev;
      return [...prev, resItem];
    });
  };

  const locationLabel =
    locationKey === 'pin' ? customLocationLabel :
    locationKey === 'gps' ? (t?.loc_gps || 'Current GPS Area') :
    (t?.loc_default || 'Bengaluru (Optional PIN below)');

  const getFacilityTypeLabel = (type) => {
    switch (type) {
      case 'govt_hospital': return t?.fac_govt_hospital || 'Govt Hospital';
      case 'phc': return t?.fac_phc || 'PHC Dispensary';
      case 'jan_aushadhi': return t?.fac_jan_aushadhi || 'Jan Aushadhi';
      case 'private_pharmacy': return t?.fac_retail || 'Retail Chemist';
      case 'diagnostic_center': return t?.fac_diagnostic || 'Diagnostic Lab';
      default: return t?.fac_center || 'Pharmacy';
    }
  };

  const strengthOptions = searchMeta.strength_options || [];
  const mustPickStrength = Boolean(searchMeta.requires_strength_selection && !selectedMedicineId && strengthOptions.length > 1);

  return (
    <div style={{ maxWidth: '1240px', margin: '0 auto', padding: '20px 16px' }}>
      {/* SEARCH HERO */}
      <section aria-label="Medicine Search" style={{
        background: '#ffffff',
        borderRadius: '16px',
        border: '1px solid #e2e8f0',
        padding: '22px',
        boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05)',
        marginBottom: '20px'
      }}>
        <div style={{ maxWidth: '860px', margin: '0 auto' }}>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a', textAlign: 'center', marginBottom: '6px' }}>
            {t?.patient_hero_title || 'Find Verified Medicine Stock Near You'}
          </h1>
          <p style={{ fontSize: '14px', color: '#475569', textAlign: 'center', marginBottom: '16px' }}>
            {t?.patient_hero_sub || 'Compare fresh verified stock, opening hours, and unit prices before reserving a 4-hour pickup hold.'}
          </p>

          {ENABLE_DIAGNOSTICS && (
            <div style={{ display: 'flex', maxWidth: '380px', margin: '0 auto 14px', background: '#f1f5f9', borderRadius: '10px', padding: '3px' }}>
              <button
                type="button"
                onClick={() => { setSearchMode('medicines'); setSearchQuery(''); }}
                style={{ flex: 1, padding: '8px', borderRadius: '8px', border: 'none', background: searchMode === 'medicines' ? '#fff' : 'transparent', fontWeight: 700, cursor: 'pointer' }}
              >
                <Pill size={14} style={{ display: 'inline' }} /> {t?.tab_medicines_stock || 'Medicines'}
              </button>
              <button
                type="button"
                onClick={() => { setSearchMode('services'); setSearchQuery(''); }}
                style={{ flex: 1, padding: '8px', borderRadius: '8px', border: 'none', background: searchMode === 'services' ? '#fff' : 'transparent', fontWeight: 700, cursor: 'pointer' }}
              >
                <Microscope size={14} style={{ display: 'inline' }} /> {t?.tab_diagnostic_tests || 'Diagnostics'}
              </button>
            </div>
          )}

          {/* Search Input Bar */}
          <div style={{ position: 'relative' }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              border: '2px solid #0f766e',
              borderRadius: '12px',
              padding: '4px 6px',
              background: '#ffffff',
              boxShadow: '0 4px 12px rgba(15, 118, 110, 0.10)'
            }}>
              <Search size={20} color="#0f766e" style={{ marginLeft: '8px', flexShrink: 0 }} aria-hidden="true" />
              <label htmlFor="patient-medicine-search" style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0,0,0,0)' }}>
                Search medicine by brand, generic, or composition
              </label>
              <input
                id="patient-medicine-search"
                type="text"
                placeholder={t?.search_med_placeholder || 'Search medicine brand, generic name, or composition (e.g. Dolo 650, Paracetamol)...'}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSelectedMedicineId(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setSuggestions([]);
                    executeSearch(searchQuery, userLocation, searchMode, facilityType, inStockOnly, sortMode, null);
                  }
                }}
                style={{
                  flex: 1,
                  border: 'none',
                  outline: 'none',
                  padding: '10px 10px',
                  fontSize: '15px',
                  fontWeight: 500,
                  minWidth: 0
                }}
              />

              <button
                type="button"
                onClick={handleVoiceSearch}
                aria-label={t?.voice_search_title || 'Voice Search'}
                title={t?.voice_search_title || 'Voice Search'}
                style={{
                  background: isListening ? '#fee2e2' : '#f1f5f9',
                  border: '1px solid #cbd5e1',
                  color: isListening ? '#dc2626' : '#334155',
                  borderRadius: '8px',
                  width: '44px',
                  height: '44px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  marginRight: '6px',
                  flexShrink: 0
                }}
              >
                {isListening ? <MicOff size={18} /> : <Mic size={18} />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setSuggestions([]);
                  executeSearch(searchQuery, userLocation, searchMode, facilityType, inStockOnly, sortMode, null);
                }}
                className="btn-primary"
                style={{ padding: '0 18px', borderRadius: '8px', minHeight: '44px', flexShrink: 0 }}
              >
                {t?.btn_search || 'Search'}
              </button>
            </div>

            {/* Autocomplete Suggestions */}
            {suggestions.length > 0 && (
              <div role="listbox" aria-label="Medicine suggestions" style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '12px',
                marginTop: '6px',
                boxShadow: '0 12px 28px rgba(15, 23, 42, 0.14)',
                zIndex: 50,
                overflow: 'hidden'
              }}>
                {suggestions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    role="option"
                    onClick={() => {
                      setSearchQuery(s.brand_name);
                      setSelectedMedicineId(s.id);
                      setSuggestions([]);
                      apiClient.logSearchSelection(searchQuery, s.id, currentLang).catch(() => {});
                      executeSearch(s.brand_name, userLocation, 'medicines', facilityType, inStockOnly, sortMode, s.id);
                    }}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      background: '#ffffff',
                      border: 'none',
                      borderBottom: '1px solid #f1f5f9',
                      padding: '10px 14px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      minHeight: '44px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <Pill size={14} color="#0f766e" />
                      <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '14px' }}>{s.brand_name}</span>
                      {s.strength && (
                        <span style={{ fontSize: '12px', fontWeight: 700, color: '#0f766e', background: '#f0fdfa', padding: '2px 7px', borderRadius: '6px' }}>
                          {s.strength} • {s.form}
                        </span>
                      )}
                      <span style={{ fontSize: '12px', color: '#64748b' }}>({s.generic_name})</span>
                    </div>
                    <span style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: '999px',
                      background: s.label_type === 'generic' ? '#f5f3ff' : '#f1f5f9',
                      color: s.label_type === 'generic' ? '#5b21b6' : '#334155'
                    }}>
                      {s.label_type === 'generic' ? 'Generic' : 'Brand'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Voice Confirmation Prompt ("We heard: ...") */}
          {pendingVoiceText && (
            <div data-testid="voice-confirm-banner" style={{
              marginTop: '12px',
              background: '#f0fdfa',
              border: '1px solid #5eead4',
              borderRadius: '12px',
              padding: '12px 14px',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '1 1 240px' }}>
                <Mic size={16} color="#0f766e" />
                <span style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>
                  {t?.voice_heard_prefix || 'We heard:'}
                </span>
                <input
                  type="text"
                  aria-label="Edit voice query"
                  value={pendingVoiceText}
                  onChange={(e) => setPendingVoiceText(e.target.value)}
                  style={{ flex: 1, padding: '6px 10px', borderRadius: '8px', border: '1px solid #99f6e4', background: '#fff' }}
                />
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" onClick={confirmVoiceSearch} className="btn-primary" style={{ padding: '6px 14px', minHeight: '36px', borderRadius: '8px', fontSize: '12px' }}>
                  {t?.voice_confirm_search || 'Search this'}
                </button>
                <button type="button" onClick={() => setPendingVoiceText('')} className="btn-secondary" style={{ padding: '6px 12px', minHeight: '36px', borderRadius: '8px', fontSize: '12px' }}>
                  {t?.voice_discard || 'Clear'}
                </button>
              </div>
            </div>
          )}

          {/* Location + Manual PIN Code + Sort & Filter Bar */}
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            marginTop: '14px'
          }}>
            <form onSubmit={handleApplyPincode} style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: '#f8fafc',
                border: '1px solid #cbd5e1',
                padding: '6px 10px',
                borderRadius: '8px',
                fontSize: '12px',
                color: '#1e293b',
                fontWeight: 600
              }}>
                <MapPin size={14} color="#0f766e" />
                <span>{locationLabel}</span>
              </div>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                aria-label="Manual 6-digit PIN code"
                placeholder={t?.pincode_placeholder || 'PIN code (e.g. 560011)'}
                value={pincodeInput}
                onChange={(e) => setPincodeInput(e.target.value.replace(/\D/g, ''))}
                style={{
                  width: '150px',
                  padding: '6px 10px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '12px',
                  minHeight: '34px'
                }}
              />
              <button
                type="submit"
                disabled={pincodeLoading || pincodeInput.length !== 6}
                className="btn-secondary"
                style={{ padding: '6px 10px', fontSize: '12px', borderRadius: '8px', minHeight: '34px' }}
              >
                {pincodeLoading ? '...' : (t?.pincode_apply || 'Set PIN')}
              </button>
            </form>

            {/* Sort Selector: Freshest | Nearest | Cheapest (Zero composite score) */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }} role="group" aria-label="Sort results">
              {[
                { id: 'freshest', label: t?.sort_freshest || 'Freshest' },
                { id: 'nearest', label: t?.sort_nearest || 'Nearest' },
                { id: 'cheapest', label: t?.sort_cheapest || 'Cheapest' }
              ].map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSortChange(opt.id)}
                  style={{
                    padding: '6px 12px',
                    minHeight: '34px',
                    borderRadius: '8px',
                    border: '1px solid ' + (sortMode === opt.id ? '#0f766e' : '#cbd5e1'),
                    background: sortMode === opt.id ? '#0f766e' : '#ffffff',
                    color: sortMode === opt.id ? '#ffffff' : '#334155',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {opt.label}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setShowMap(!showMap)}
                className="btn-secondary"
                style={{ padding: '6px 12px', fontSize: '12px', borderRadius: '8px', minHeight: '34px' }}
              >
                <MapIcon size={13} />
                <span>{showMap ? (t?.btn_hide_map || 'Hide Map') : (t?.btn_view_map || 'View Map')}</span>
              </button>
            </div>
          </div>

          {/* Store Type Filters */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '10px' }}>
            {[
              { id: '', label: t?.filter_all_facilities || 'All Facilities' },
              { id: 'jan_aushadhi', label: t?.filter_jan_aushadhi || 'Jan Aushadhi' },
              { id: 'phc', label: t?.filter_phc_dispensaries || 'PHC Dispensaries' },
              { id: 'govt_hospital', label: t?.filter_govt_hospitals || 'Govt Hospitals' },
              { id: 'private_pharmacy', label: t?.fac_retail || 'Retail Chemist' }
            ].map(f => (
              <button
                key={f.id || 'all'}
                type="button"
                onClick={() => handleFilterChange(f.id, inStockOnly)}
                style={{
                  padding: '5px 12px',
                  minHeight: '32px',
                  borderRadius: '999px',
                  border: '1px solid ' + (facilityType === f.id ? '#0f766e' : '#e2e8f0'),
                  background: facilityType === f.id ? '#f0fdfa' : '#ffffff',
                  color: facilityType === f.id ? '#0f766e' : '#475569',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* LAZY-LOADED MAP */}
      {showMap && (
        <div style={{
          height: '320px',
          background: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          marginBottom: '20px',
          overflow: 'hidden'
        }}>
          <Suspense fallback={<div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>Loading map...</div>}>
            <MapComponent
              facilities={results
                .filter(r => r.facility && r.facility.id)
                .map(r => ({
                  ...r.facility,
                  status: r.inventory?.status
                }))}
              userLocation={userLocation}
              onSelectFacility={() => {}}
            />
          </Suspense>
        </div>
      )}

      {/* STRENGTH SELECTOR BAR (Never merges strengths or dosage forms) */}
      {searchMode === 'medicines' && strengthOptions.length > 0 && !symptomCategory && (
        <section aria-label="Strength and Form Selector" data-testid="strength-selector" style={{
          background: '#ffffff',
          border: mustPickStrength ? '2px solid #0f766e' : '1px solid #e2e8f0',
          borderRadius: '14px',
          padding: '14px 18px',
          marginBottom: '16px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
            <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>
              {mustPickStrength ? 'Step 1: Select exact strength & dosage form before reserving:' : 'Matched Medicine Strengths & Forms:'}
            </div>
            {selectedMedicineId && (
              <button
                type="button"
                onClick={() => {
                  setSelectedMedicineId(null);
                  executeSearch(searchQuery, userLocation, 'medicines', facilityType, inStockOnly, sortMode, null);
                }}
                style={{ background: 'none', border: 'none', color: '#0f766e', fontSize: '12px', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline' }}
              >
                Show all matched strengths
              </button>
            )}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {strengthOptions.map(opt => {
              const active = selectedMedicineId === opt.medicine_id;
              return (
                <button
                  key={opt.medicine_id}
                  type="button"
                  onClick={() => handleSelectStrength(opt)}
                  style={{
                    padding: '8px 14px',
                    minHeight: '38px',
                    borderRadius: '10px',
                    border: active ? '2px solid #0f766e' : '1px solid #cbd5e1',
                    background: active ? '#f0fdfa' : '#f8fafc',
                    color: active ? '#0f766e' : '#0f172a',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {opt.brand_name} — {opt.strength || 'Standard'} ({opt.form})
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* RESULTS AREA */}
      {searchMode === 'medicines' && (
        <div>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '48px 0', color: '#475569' }}>
              <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 8px', color: '#0f766e' }} />
              <div>{t?.loading_meds || 'Checking verified pharmacy stock...'}</div>
            </div>
          ) : searchError ? (
            <div role="alert" style={{ background: '#fef2f2', borderRadius: '16px', border: '1px solid #fecaca', padding: '28px', textAlign: 'center', color: '#991b1b' }}>
              <AlertCircle size={30} style={{ margin: '0 auto 10px' }} />
              <h2 style={{ fontSize: '16px', fontWeight: 800 }}>Search Unavailable</h2>
              <p style={{ fontSize: '13px', margin: '6px auto 14px' }}>{searchError}</p>
              <button type="button" onClick={() => executeSearch(searchQuery)} className="btn-primary" style={{ padding: '8px 18px', borderRadius: '8px' }}>
                Retry Search
              </button>
            </div>
          ) : symptomCategory ? (
            /* SYMPTOM QUERY SCREEN: "Ask your pharmacist" — zero product auto-recommendation */
            <section data-testid="ask-pharmacist-category" style={{
              background: '#ffffff',
              borderRadius: '16px',
              border: '2px solid #99f6e4',
              padding: '28px 24px',
              maxWidth: '760px',
              margin: '0 auto'
            }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: '#f0fdfa', color: '#0f766e', padding: '6px 12px', borderRadius: '999px', fontSize: '12px', fontWeight: 800, marginBottom: '12px' }}>
                <Stethoscope size={15} /> Symptom Category Guidance
              </div>
              <h2 style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>
                {t?.ask_pharmacist_title || symptomCategory.heading || 'Ask your pharmacist'}
              </h2>
              <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f766e', marginBottom: '10px' }}>
                Category: {symptomCategory.category} (Query: &ldquo;{symptomCategory.raw_query}&rdquo;)
              </div>
              <p style={{ fontSize: '14px', color: '#334155', lineHeight: 1.6, marginBottom: '16px' }}>
                {symptomCategory.guidance}
              </p>
              <p style={{ fontSize: '12px', color: '#64748b', marginBottom: '18px' }}>
                Swasthya does not auto-recommend medicine brands for symptoms. Search the exact prescribed drug name or generic composition given by your doctor or pharmacist.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSymptomCategory(null);
                  executeSearch('', userLocation, 'medicines', facilityType, inStockOnly, sortMode, null);
                }}
                className="btn-primary"
                style={{ padding: '10px 18px', borderRadius: '10px' }}
              >
                Search Medicine by Name
              </button>
            </section>
          ) : noResultsInfo ? (
            /* NO-RESULTS SCREEN (Never fabricates products) */
            <section data-testid="no-results-panel" style={{
              background: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              padding: '32px 24px',
              maxWidth: '760px',
              margin: '0 auto',
              textAlign: 'center'
            }}>
              <Pill size={34} color="#64748b" style={{ margin: '0 auto 12px' }} />
              <h2 style={{ fontSize: '19px', fontWeight: 800, color: '#0f172a' }}>
                {t?.not_in_catalog_title || noResultsInfo.message || 'This medicine is not in our current catalog.'}
              </h2>
              <p style={{ fontSize: '13px', color: '#475569', marginTop: '6px' }}>
                No stock or pharmacy result was fabricated for &ldquo;{searchQuery}&rdquo;. Try checking spelling or searching by generic active composition.
              </p>

              {noResultsInfo.spelling_suggestions?.length > 0 && (
                <div style={{ marginTop: '18px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '8px' }}>Did you mean:</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center' }}>
                    {noResultsInfo.spelling_suggestions.map(s => (
                      <button
                        key={s.medicine_id}
                        type="button"
                        onClick={() => {
                          setSearchQuery(s.label);
                          setSelectedMedicineId(s.medicine_id);
                          executeSearch(s.label, userLocation, 'medicines', facilityType, inStockOnly, sortMode, s.medicine_id);
                        }}
                        className="btn-secondary"
                        style={{ padding: '6px 12px', borderRadius: '8px', fontSize: '12px' }}
                      >
                        {s.label} ({s.strength} {s.form})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {noResultsInfo.categories?.length > 0 && (
                <div style={{ marginTop: '20px', textAlign: 'left', borderTop: '1px solid #f1f5f9', paddingTop: '16px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#475569', marginBottom: '8px' }}>Browse Guidance Categories:</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {noResultsInfo.categories.slice(0, 6).map(c => (
                      <span key={c.category} style={{ fontSize: '12px', background: '#f8fafc', border: '1px solid #e2e8f0', padding: '4px 10px', borderRadius: '999px', color: '#334155' }}>
                        {c.category}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>
          ) : mustPickStrength ? (
            <div style={{ textAlign: 'center', padding: '24px', color: '#475569', fontSize: '14px', background: '#f8fafc', borderRadius: '14px', border: '1px dashed #cbd5e1' }}>
              Select one of the strengths above to inspect pharmacy stock, pricing, and 4-hour hold options.
            </div>
          ) : results.length === 0 ? (
            <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '36px 24px', textAlign: 'center' }}>
              <h2 style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>No verified pharmacy stock matched active filters</h2>
              <button onClick={onNavigateFacility} className="btn-primary" style={{ marginTop: '14px', padding: '10px 18px', borderRadius: '10px' }}>
                Staff? Register Your Pharmacy <ArrowRight size={15} />
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ fontSize: '13px', color: '#475569', fontWeight: 600 }}>
                Showing {results.length} result{results.length === 1 ? '' : 's'} sorted by <strong>{sortMode}</strong>
              </div>

              {results.map((res, index) => {
                const fac = res.facility;
                const med = res.medicine || {};
                const inv = res.inventory || res;
                const isUnknown = !fac || res.availability_state === 'unknown';
                const isStale = res.freshness === 'stale';
                const isAging = res.freshness === 'aging';
                const isReservable = res.availability_state === 'reservable';
                const matchLabel = getMatchReasonLabel(res.match_reason);
                const exactVerifiedText = res.last_verified_at ? new Date(res.last_verified_at).toLocaleString() : null;
                const compareKey = res.inventory_id || `${fac?.id}-${med.id}`;
                const isCompared = compareItems.some(c => (c.inventory_id || `${c.facility?.id}-${c.medicine?.id}`) === compareKey);

                return (
                  <article
                    key={compareKey || index}
                    data-testid="search-result-card"
                    style={{
                      background: isStale ? '#fffbeb' : '#ffffff',
                      borderRadius: '14px',
                      border: isStale ? '1px solid #fcd34d' : '1px solid #e2e8f0',
                      padding: '18px',
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '16px'
                    }}
                  >
                    {/* Medicine Info (never translated) */}
                    <div style={{ minWidth: '240px', flex: '1 1 280px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>{med.brand_name}</span>
                        <span style={{ fontSize: '11px', background: '#f1f5f9', color: '#334155', padding: '2px 8px', borderRadius: '4px', fontWeight: 700, textTransform: 'capitalize' }}>
                          {med.strength} • {med.form || 'tablet'}
                        </span>
                        {matchLabel && (
                          <span style={{ fontSize: '11px', background: '#eff6ff', color: '#1d4ed8', padding: '2px 8px', borderRadius: '999px', fontWeight: 600 }}>
                            {matchLabel}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '13px', color: '#475569', marginTop: '3px' }}>
                        {med.composition || med.generic_name}
                      </div>

                      {(res.alternatives_count > 0 || inv.status === 'out_of_stock' || isUnknown) && (
                        <button
                          type="button"
                          onClick={() => setActiveAlternativesMed(med)}
                          style={{
                            background: '#f5f3ff',
                            border: '1px solid #ddd6fe',
                            color: '#5b21b6',
                            borderRadius: '8px',
                            padding: '5px 10px',
                            fontSize: '12px',
                            fontWeight: 700,
                            marginTop: '8px',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            minHeight: '32px'
                          }}
                        >
                          <Sparkles size={13} />
                          <span>
                            {res.alternatives_count > 0
                              ? `${t?.btn_view_alternatives || 'Generic Substitutes'} (${res.alternatives_count})`
                              : (t?.btn_view_alternatives || 'Generic Substitutes')}
                          </span>
                        </button>
                      )}
                    </div>

                    {/* Facility Info */}
                    <div style={{ minWidth: '240px', flex: '1 1 260px' }}>
                      {fac ? (
                        <>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>{fac.name}</span>
                            <span className={fac.type === 'phc' || fac.type === 'govt_hospital' ? 'badge-phc' : fac.type === 'jan_aushadhi' ? 'badge-janaushadhi' : 'badge-retail'}>
                              {getFacilityTypeLabel(fac.type)}
                            </span>
                            <span style={{ fontSize: '11px', background: '#eff6ff', color: '#1e40af', padding: '2px 7px', borderRadius: '6px', fontWeight: 700 }}>
                              <ShieldCheck size={11} style={{ display: 'inline', verticalAlign: 'middle' }} /> {fac.reliability?.label || 'Insufficient feedback (0)'}
                            </span>
                          </div>

                          <div style={{ fontSize: '12px', color: '#475569', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                            <MapPin size={13} color="#0f766e" />
                            <span>{fac.address}</span>
                            {res.distance_km !== null && res.distance_km !== undefined && (
                              <strong style={{ color: '#0f766e' }}>• {res.distance_km} km</strong>
                            )}
                          </div>

                          <div style={{ fontSize: '12px', color: res.is_open ? '#065f46' : '#991b1b', fontWeight: 600, marginTop: '3px' }}>
                            <Clock size={12} style={{ display: 'inline', verticalAlign: 'middle' }} /> {res.is_open ? 'Open' : 'Closed'} ({res.today_hours || 'Hours N/A'})
                          </div>

                          <div style={{ fontSize: '11px', color: isStale ? '#92400e' : isAging ? '#854d0e' : '#065f46', fontWeight: 700, marginTop: '3px' }}>
                            {res.freshness_label}
                            {exactVerifiedText && <span style={{ fontWeight: 500, color: '#475569' }}> • {exactVerifiedText}</span>}
                          </div>
                        </>
                      ) : (
                        <div style={{ fontSize: '12px', color: '#64748b', fontStyle: 'italic' }}>
                          No pharmacy inventory reported yet for this medicine.
                        </div>
                      )}
                    </div>

                    {/* Availability + Price + Actions */}
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px', minWidth: '220px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        {isUnknown ? (
                          <span style={{ background: '#f1f5f9', color: '#334155', padding: '4px 10px', borderRadius: '999px', fontSize: '12px', fontWeight: 700 }}>
                            ? Unknown Stock
                          </span>
                        ) : res.availability_state === 'out_of_stock' ? (
                          <span className="badge-outofstock"><XCircle size={12} /> {t?.status_out || 'Out of Stock'}</span>
                        ) : isStale ? (
                          <span className="badge-low"><AlertTriangle size={12} /> Stale (&gt;48h) — No Hold</span>
                        ) : isAging ? (
                          <span className="badge-low"><AlertTriangle size={12} /> Aging (24–48h) — Call first</span>
                        ) : res.availability_reason === 'CLOSING_SOON' ? (
                          <span className="badge-low"><Clock size={12} /> Closing Soon — No Hold</span>
                        ) : !res.is_open ? (
                          <span className="badge-low"><Clock size={12} /> Closed — No Hold</span>
                        ) : (
                          <span className="badge-instock"><CheckCircle2 size={12} /> {inv.status === 'low' ? 'Low Stock' : 'In Stock'} ({res.available_quantity} left)</span>
                        )}

                        <div style={{ textAlign: 'right' }}>
                          <span style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                            {res.unit_price === 0 ? 'Free / ₹0' : (res.unit_price !== null && res.unit_price !== undefined ? `₹${res.unit_price}` : '—')}
                          </span>
                          <div style={{ fontSize: '11px', color: '#64748b' }}>
                            {med.pack_size || '10 units'}
                            {res.price_per_unit !== null && res.price_per_unit !== undefined && res.unit_price > 0 ? ` (₹${res.price_per_unit}/unit)` : ''}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        {fac?.id && (
                          <button
                            type="button"
                            onClick={() => toggleCompare(res)}
                            className="btn-secondary"
                            style={{
                              padding: '6px 10px',
                              fontSize: '12px',
                              borderRadius: '8px',
                              background: isCompared ? '#f0fdfa' : '#ffffff',
                              borderColor: isCompared ? '#0f766e' : '#cbd5e1',
                              color: isCompared ? '#0f766e' : '#334155'
                            }}
                          >
                            <Scale size={13} />
                            <span>{isCompared ? 'Compared' : 'Compare'}</span>
                          </button>
                        )}

                        {fac?.phone && (
                          <a
                            href={`tel:${fac.phone}`}
                            className="btn-secondary"
                            style={{ padding: '6px 10px', fontSize: '12px', borderRadius: '8px' }}
                          >
                            <Phone size={13} color="#0f766e" />
                            <span>Call pharmacy</span>
                          </a>
                        )}

                        {fac?.latitude && fac?.longitude && (
                          <a
                            href={`https://www.google.com/maps/dir/?api=1&destination=${fac.latitude},${fac.longitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Directions to ${fac.name}`}
                            className="btn-secondary"
                            style={{ padding: '6px 10px', fontSize: '12px', borderRadius: '8px' }}
                          >
                            <Navigation size={13} color="#0f766e" />
                          </a>
                        )}

                        {fac?.id && (
                          <>
                            <button
                              type="button"
                              aria-label={`Verify stock at ${fac.name}`}
                              onClick={() => setActiveFeedbackItem(res)}
                              className="btn-secondary"
                              style={{ padding: '6px 10px', borderRadius: '8px' }}
                            >
                              <ThumbsUp size={13} color="#059669" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Report issue at ${fac.name}`}
                              onClick={() => setActiveReportItem(res)}
                              className="btn-secondary"
                              style={{ padding: '6px 10px', borderRadius: '8px' }}
                            >
                              <AlertOctagon size={13} color="#dc2626" />
                            </button>
                          </>
                        )}

                        {isReservable ? (
                          <button
                            type="button"
                            onClick={() => setActiveReservationItem(res)}
                            className="btn-primary"
                            style={{ padding: '8px 14px', fontSize: '12px', borderRadius: '8px', minHeight: '44px' }}
                          >
                            <Ticket size={14} />
                            <span>{t?.btn_lock_pass || 'Hold 4-Hr Pass'}</span>
                          </button>
                        ) : (
                          <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 600, padding: '0 4px' }}>
                            Hold unavailable
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SIDE-BY-SIDE COMPARE FLOATING BAR */}
      {compareItems.length > 0 && (
        <div style={{
          position: 'fixed',
          bottom: '20px',
          left: '50%',
          transform: 'translateX(-50%)',
          background: '#0f172a',
          color: '#ffffff',
          padding: '10px 18px',
          borderRadius: '999px',
          boxShadow: '0 10px 25px rgba(15, 23, 42, 0.35)',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          zIndex: 900
        }}>
          <span style={{ fontSize: '13px', fontWeight: 700 }}>{compareItems.length}/3 pharmacies selected</span>
          <button
            type="button"
            onClick={() => setShowCompareModal(true)}
            className="btn-primary"
            style={{ padding: '6px 14px', borderRadius: '999px', minHeight: '36px', fontSize: '12px' }}
          >
            {t?.compare_selected || 'Compare Pharmacies'}
          </button>
          <button
            type="button"
            onClick={() => setCompareItems([])}
            style={{ background: 'transparent', border: 'none', color: '#cbd5e1', fontSize: '12px', cursor: 'pointer' }}
          >
            {t?.compare_clear || 'Clear'}
          </button>
        </div>
      )}

      {/* MODALS */}
      {showCompareModal && (
        <CompareModal
          items={compareItems}
          onClose={() => setShowCompareModal(false)}
          onReserve={(chosen) => setActiveReservationItem(chosen)}
        />
      )}

      {activeReservationItem && (
        <ReservationModal
          item={activeReservationItem}
          user={user}
          onUserLogin={onLoginClick}
          onClose={() => setActiveReservationItem(null)}
          onSuccess={() => executeSearch(searchQuery, userLocation, searchMode, facilityType, inStockOnly, sortMode, selectedMedicineId)}
          t={t}
        />
      )}

      {activeAlternativesMed && (
        <AlternativesModal
          medicine={activeAlternativesMed}
          userLocation={userLocation}
          onClose={() => setActiveAlternativesMed(null)}
          onReserve={(altItem) => {
            setActiveAlternativesMed(null);
            setActiveReservationItem(altItem);
          }}
          t={t}
        />
      )}

      {activeFeedbackItem?.facility && (
        <FeedbackModal
          facility={activeFeedbackItem.facility}
          reservation={null}
          onClose={() => setActiveFeedbackItem(null)}
          onSuccess={() => executeSearch(searchQuery, userLocation, searchMode, facilityType, inStockOnly, sortMode, selectedMedicineId)}
          t={t}
        />
      )}

      {activeReportItem?.facility && (
        <ReportModal
          facility={activeReportItem.facility}
          medicine={activeReportItem.medicine}
          onClose={() => setActiveReportItem(null)}
          onSuccess={() => executeSearch(searchQuery, userLocation, searchMode, facilityType, inStockOnly, sortMode, selectedMedicineId)}
        />
      )}
    </div>
  );
}
