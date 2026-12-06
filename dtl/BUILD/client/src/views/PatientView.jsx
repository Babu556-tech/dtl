import React, { useState, useEffect, useRef } from 'react';
import { apiClient } from '../services/api';
import MapComponent from '../components/MapComponent';
import AlternativesModal from '../components/AlternativesModal';
import ReservationModal from '../components/ReservationModal';
import FeedbackModal from '../components/FeedbackModal';
import ReportModal from '../components/ReportModal';
import {
  Search, Mic, MicOff, MapPin, Navigation, Phone, Clock,
  ShieldCheck, AlertCircle, Sparkles, Filter, ChevronRight,
  RefreshCw, CheckCircle2, AlertTriangle, Pill, Ticket, Map as MapIcon,
  ArrowRight, ExternalLink, Microscope, Stethoscope, Building2, ThumbsUp, AlertOctagon
} from 'lucide-react';

const ENABLE_DIAGNOSTICS = import.meta.env.VITE_ENABLE_DIAGNOSTICS === 'true';

export default function PatientView({
  t,
  currentLang,
  user,
  onLoginClick,
  onNavigateFacility,
  initialQuery = '',
  initialTab = 'medicines'
}) {
  const [searchMode, setSearchMode] = useState(initialTab || 'medicines'); // 'medicines' | 'services'
  const [searchQuery, setSearchQuery] = useState(initialQuery || '');
  const [facilityType, setFacilityType] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [results, setResults] = useState([]);
  const [serviceResults, setServiceResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [userLocation, setUserLocation] = useState({ latitude: 12.9716, longitude: 77.5946 });
  const [locationKey, setLocationKey] = useState('detecting');
  const [showMap, setShowMap] = useState(false);

  // Suggestions state
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Voice Search state
  const [isListening, setIsListening] = useState(false);

  // Modals state
  const [activeReservationItem, setActiveReservationItem] = useState(null);
  const [activeAlternativesMed, setActiveAlternativesMed] = useState(null);
  const [activeFeedbackItem, setActiveFeedbackItem] = useState(null);
  const [activeReportItem, setActiveReportItem] = useState(null);

  // Detect location on mount
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const loc = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
          setUserLocation(loc);
          setLocationKey('gps');
          executeSearch(initialQuery || '', loc, searchMode, facilityType, inStockOnly);
        },
        () => {
          const defaultLoc = { latitude: 12.9716, longitude: 77.5946 };
          setUserLocation(defaultLoc);
          setLocationKey('default');
          executeSearch(initialQuery || '', defaultLoc, searchMode, facilityType, inStockOnly);
        },
        { timeout: 5000, enableHighAccuracy: false }
      );
    } else {
      const defaultLoc = { latitude: 12.9716, longitude: 77.5946 };
      setUserLocation(defaultLoc);
      setLocationKey('city');
      executeSearch(initialQuery || '', defaultLoc, searchMode, facilityType, inStockOnly);
    }
  }, [initialQuery, searchMode]);

  const locationLabel =
    locationKey === 'gps' ? (t?.loc_gps || 'Current Location (GPS)') :
    locationKey === 'default' ? (t?.loc_default || 'Bengaluru (Default)') :
    locationKey === 'city' ? (t?.loc_city || 'Bengaluru') :
    (t?.loc_detecting || 'Detecting location...');

  const executeSearch = async (query, loc = userLocation, mode = searchMode, type = facilityType, stockOnly = inStockOnly) => {
    setLoading(true);
    setSearchError(null);
    try {
      if (mode === 'medicines') {
        const params = {
          lat: loc.latitude,
          lng: loc.longitude,
          ...(query ? { q: query.trim() } : {}),
          ...(type ? { type } : {}),
          ...(stockOnly ? { in_stock_only: 'true' } : {})
        };
        const data = await apiClient.searchMedicines(params);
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
      console.warn('Search error:', err);
      setSearchError(err.message || 'Unable to reach availability server. Please try again.');
      setResults([]);
      setServiceResults([]);
    } finally {
      setLoading(false);
    }
  };

  // Autocomplete suggestions
  useEffect(() => {
    if (!searchQuery.trim() || searchQuery.length < 2 || searchMode !== 'medicines') {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      apiClient.suggest(searchQuery.trim())
        .then(res => setSuggestions(res.suggestions || []))
        .catch(() => {});
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery, searchMode]);

  // Voice Search Handler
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
      setSearchQuery(text);
      executeSearch(text, userLocation, searchMode, facilityType, inStockOnly);
    };
    recognition.start();
  };

  const handleFilterChange = (newType, newStock) => {
    setFacilityType(newType);
    setInStockOnly(newStock);
    executeSearch(searchQuery, userLocation, searchMode, newType, newStock);
  };

  const handleTabSwitch = (mode) => {
    setSearchMode(mode);
    setSearchQuery('');
    setSuggestions([]);
    executeSearch('', userLocation, mode, facilityType, inStockOnly);
  };

  const getFacilityTypeLabel = (type) => {
    switch (type) {
      case 'govt_hospital': return t?.fac_govt_hospital || 'Govt Hospital';
      case 'phc': return t?.fac_phc || 'PHC Dispensary';
      case 'jan_aushadhi': return t?.fac_jan_aushadhi || 'Jan Aushadhi';
      case 'private_pharmacy': return t?.fac_retail || 'Retail Chemist';
      case 'diagnostic_center': return t?.fac_diagnostic || 'Diagnostic Lab';
      default: return t?.fac_center || 'Healthcare Center';
    }
  };

  return (
    <div style={{ maxWidth: '1240px', margin: '0 auto', padding: '24px 16px' }}>
      {/* SEARCH HERO */}
      <div style={{
        background: '#ffffff',
        borderRadius: '16px',
        border: '1px solid #e2e8f0',
        padding: '24px',
        boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05)',
        marginBottom: '20px'
      }}>
        <div style={{ maxWidth: '820px', margin: '0 auto' }}>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a', textAlign: 'center', marginBottom: '6px' }}>
            {t?.patient_hero_title || 'Public Healthcare Medicine & Hospital Services Availability'}
          </h1>
          <p style={{ fontSize: '14px', color: '#64748b', textAlign: 'center', marginBottom: '18px' }}>
            {t?.patient_hero_sub || 'Verify drug availability and diagnostic machine operational status before traveling.'}
          </p>

          {/* Mode Switcher: Medicines vs Diagnostic Services (Diagnostics gated behind feature flag) */}
          {ENABLE_DIAGNOSTICS && (
            <div style={{
              display: 'flex',
              maxWidth: '380px',
              margin: '0 auto 16px',
              background: '#f1f5f9',
              borderRadius: '10px',
              padding: '3px',
              border: '1px solid #e2e8f0'
            }}>
              <button
                type="button"
                onClick={() => handleTabSwitch('medicines')}
                style={{
                  flex: 1,
                  padding: '7px 12px',
                  borderRadius: '8px',
                  border: 'none',
                  background: searchMode === 'medicines' ? '#ffffff' : 'transparent',
                  color: searchMode === 'medicines' ? '#0f766e' : '#64748b',
                  fontWeight: searchMode === 'medicines' ? 700 : 500,
                  fontSize: '13px',
                  cursor: 'pointer',
                  boxShadow: searchMode === 'medicines' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px'
                }}
              >
                <Pill size={15} />
                <span>{t?.tab_medicines_stock || 'Medicines Stock'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleTabSwitch('services')}
                style={{
                  flex: 1,
                  padding: '7px 12px',
                  borderRadius: '8px',
                  border: 'none',
                  background: searchMode === 'services' ? '#ffffff' : 'transparent',
                  color: searchMode === 'services' ? '#0f766e' : '#64748b',
                  fontWeight: searchMode === 'services' ? 700 : 500,
                  fontSize: '13px',
                  cursor: 'pointer',
                  boxShadow: searchMode === 'services' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px'
                }}
              >
                <Microscope size={15} />
                <span>{t?.tab_diagnostic_tests || 'Diagnostic Tests'}</span>
              </button>
            </div>
          )}

          {/* Search Input Box */}
          <div style={{ position: 'relative' }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              border: '2px solid #0f766e',
              borderRadius: '12px',
              padding: '4px 6px',
              background: '#ffffff',
              boxShadow: '0 4px 12px rgba(15, 118, 110, 0.12)'
            }}>
              <Search size={20} color="#0f766e" style={{ marginLeft: '10px' }} />
              <input
                type="text"
                placeholder={
                  searchMode === 'medicines'
                    ? (t?.search_med_placeholder || "Search brand name, generic salt, or symptom (e.g. Dolo 650, Paracetamol, Fever, Sugar)...")
                    : (t?.search_diag_placeholder || "Search diagnostic test (e.g. CBC, Blood Sugar, X-Ray, ECG, Lipid, Urine)...")
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && executeSearch(searchQuery)}
                style={{
                  flex: 1,
                  border: 'none',
                  outline: 'none',
                  padding: '10px 12px',
                  fontSize: '15px',
                  fontWeight: 500,
                  color: '#0f172a'
                }}
              />

              {/* Voice Search */}
              <button
                type="button"
                onClick={handleVoiceSearch}
                title={t?.voice_search_title || 'Voice Search (English / Kannada / Hindi)'}
                style={{
                  background: isListening ? '#fee2e2' : '#f1f5f9',
                  border: 'none',
                  color: isListening ? '#dc2626' : '#475569',
                  borderRadius: '8px',
                  width: '38px',
                  height: '38px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  marginRight: '6px'
                }}
              >
                {isListening ? <MicOff size={18} /> : <Mic size={18} />}
              </button>

              {/* Submit Search */}
              <button
                type="button"
                onClick={() => executeSearch(searchQuery)}
                className="btn-primary"
                style={{ padding: '9px 18px', borderRadius: '8px' }}
              >
                {t?.btn_search || 'Search'}
              </button>
            </div>

            {/* Suggestions Dropdown */}
            {suggestions.length > 0 && (
              <div style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '12px',
                marginTop: '6px',
                boxShadow: '0 10px 25px rgba(0,0,0,0.1)',
                zIndex: 50,
                overflow: 'hidden'
              }}>
                {suggestions.map((s, idx) => (
                  <div
                    key={idx}
                    onClick={() => {
                      const text = s.brand_name || s.alias || '';
                      setSearchQuery(text);
                      setSuggestions([]);
                      executeSearch(text);
                    }}
                    style={{
                      padding: '10px 16px',
                      borderBottom: '1px solid #f1f5f9',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '13px'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = '#f8fafc'}
                    onMouseLeave={(e) => e.currentTarget.style.background = '#ffffff'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Pill size={14} color="#0f766e" />
                      <span style={{ fontWeight: 600, color: '#0f172a' }}>{s.brand_name || s.alias}</span>
                      {s.generic_name && (
                        <span style={{ color: '#64748b', fontSize: '12px' }}>({s.generic_name})</span>
                      )}
                    </div>
                    {s.language && (
                      <span style={{ fontSize: '10px', background: '#f1f5f9', padding: '2px 6px', borderRadius: '4px', color: '#64748b' }}>
                        {s.language.toUpperCase()}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Location & Quick Filter Bar */}
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            marginTop: '16px',
            fontSize: '13px'
          }}>
            {/* Location Pill */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              padding: '6px 12px',
              borderRadius: '8px',
              color: '#334155'
            }}>
              <MapPin size={14} color="#0f766e" />
              <span style={{ fontWeight: 600 }}>{locationLabel}</span>
            </div>

            {/* Filter Pills */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              <button
                type="button"
                onClick={() => handleFilterChange('', false)}
                style={{
                  padding: '5px 12px',
                  borderRadius: '6px',
                  border: '1px solid ' + (!facilityType && !inStockOnly ? '#0f766e' : '#e2e8f0'),
                  background: !facilityType && !inStockOnly ? '#f0fdfa' : '#ffffff',
                  color: !facilityType && !inStockOnly ? '#0f766e' : '#475569',
                  fontWeight: 600,
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                {t?.filter_all_facilities || 'All Facilities'}
              </button>

              <button
                type="button"
                onClick={() => handleFilterChange('govt_hospital', inStockOnly)}
                style={{
                  padding: '5px 12px',
                  borderRadius: '6px',
                  border: '1px solid ' + (facilityType === 'govt_hospital' ? '#0f766e' : '#e2e8f0'),
                  background: facilityType === 'govt_hospital' ? '#f0fdfa' : '#ffffff',
                  color: facilityType === 'govt_hospital' ? '#0f766e' : '#475569',
                  fontWeight: 600,
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                {t?.filter_govt_hospitals || 'Govt Hospitals'}
              </button>

              <button
                type="button"
                onClick={() => handleFilterChange('phc', inStockOnly)}
                style={{
                  padding: '5px 12px',
                  borderRadius: '6px',
                  border: '1px solid ' + (facilityType === 'phc' ? '#0f766e' : '#e2e8f0'),
                  background: facilityType === 'phc' ? '#f0fdfa' : '#ffffff',
                  color: facilityType === 'phc' ? '#0f766e' : '#475569',
                  fontWeight: 600,
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                {t?.filter_phc_dispensaries || 'PHC Dispensaries'}
              </button>

              <button
                type="button"
                onClick={() => handleFilterChange('jan_aushadhi', inStockOnly)}
                style={{
                  padding: '5px 12px',
                  borderRadius: '6px',
                  border: '1px solid ' + (facilityType === 'jan_aushadhi' ? '#0f766e' : '#e2e8f0'),
                  background: facilityType === 'jan_aushadhi' ? '#f0fdfa' : '#ffffff',
                  color: facilityType === 'jan_aushadhi' ? '#0f766e' : '#475569',
                  fontWeight: 600,
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                {t?.filter_jan_aushadhi || 'Jan Aushadhi'}
              </button>

              <button
                type="button"
                onClick={() => setShowMap(!showMap)}
                style={{
                  padding: '5px 12px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  background: showMap ? '#0f766e' : '#ffffff',
                  color: showMap ? '#ffffff' : '#475569',
                  fontWeight: 600,
                  fontSize: '12px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <MapIcon size={13} />
                <span>{showMap ? (t?.btn_hide_map || 'Hide Map') : (t?.btn_view_map || 'View Map')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* MAP VIEW */}
      {showMap && (
        <div style={{
          height: '320px',
          background: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          marginBottom: '20px',
          overflow: 'hidden',
          boxShadow: '0 2px 8px rgba(15, 23, 42, 0.05)'
        }}>
          <MapComponent
            facilities={results
              .filter(r => r.facility && r.facility.id)
              .map(r => ({
                ...r.facility,
                id: r.facility.id,
                name: r.facility.name,
                latitude: r.facility.latitude || 12.9716,
                longitude: r.facility.longitude || 77.5946,
                address: r.facility.address,
                type: r.facility.type,
                status: r.inventory?.status
              }))}
            userLocation={userLocation}
            onSelectFacility={() => {}}
          />
        </div>
      )}

      {/* SEARCH RESULTS: MEDICINES MODE */}
      {searchMode === 'medicines' && (
        <div>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '48px 0', color: '#64748b' }}>
              <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 8px', color: '#0f766e' }} />
              <div>{t?.loading_meds || 'Checking live hospital & pharmacy stock...'}</div>
            </div>
          ) : searchError ? (
            <div style={{
              background: '#fef2f2',
              borderRadius: '16px',
              border: '1px solid #fecaca',
              padding: '32px 24px',
              textAlign: 'center',
              color: '#991b1b'
            }}>
              <AlertCircle size={32} color="#dc2626" style={{ margin: '0 auto 10px' }} />
              <h3 style={{ fontSize: '16px', fontWeight: 800 }}>Search Failed</h3>
              <p style={{ fontSize: '13px', margin: '6px auto 16px', maxWidth: '420px' }}>{searchError}</p>
              <button
                type="button"
                onClick={() => executeSearch(searchQuery)}
                className="btn-primary"
                style={{ padding: '8px 18px', borderRadius: '8px' }}
              >
                Retry Search
              </button>
            </div>
          ) : results.length === 0 ? (
            <div style={{
              background: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              padding: '48px 24px',
              textAlign: 'center',
              boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05)'
            }}>
              <div style={{
                width: '56px',
                height: '56px',
                background: '#f0fdfa',
                color: '#0f766e',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px'
              }}>
                <Pill size={28} />
              </div>
              <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
                {searchQuery
                  ? `${t?.empty_meds_title_query || 'No matching facilities found for'} "${searchQuery}"`
                  : (t?.empty_meds_title_none || 'No Healthcare Facilities Registered in This Area Yet')}
              </h3>
              <p style={{ fontSize: '14px', color: '#64748b', maxWidth: '440px', margin: '8px auto 20px' }}>
                {searchQuery
                  ? (t?.empty_meds_sub_query || 'Try searching by generic salt (e.g. Paracetamol) or symptom (e.g. fever, headache), or clear active filters.')
                  : (t?.empty_meds_sub_none || 'Hospital and pharmacy staff can register their facility to start listing real medicine stock and diagnostic services.')}
              </p>

              <button
                onClick={onNavigateFacility}
                className="btn-primary"
                style={{ padding: '10px 20px', borderRadius: '10px' }}
              >
                <span>{t?.btn_register_facility_cta || 'Hospital or Pharmacy Staff? Register Your Facility'}</span>
                <ArrowRight size={15} />
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ fontSize: '13px', color: '#64748b', fontWeight: 600 }}>
                {t?.results_found_prefix || 'Found'} {results.length} {t?.results_found_med_suffix || `verified availability result${results.length > 1 ? 's' : ''}:`}
              </div>

              {results.map((res, index) => {
                const fac = res.facility;
                const med = res.medicine || {};
                const inv = res.inventory || res;
                const isUnknown = !fac || inv.status === 'unknown';
                const isStale = res.freshness === 'stale';
                const isStocked = !isUnknown && (inv.status === 'in_stock' || inv.status === 'low');
                const exactUpdatedText = res.last_updated ? new Date(res.last_updated).toLocaleString() : null;

                return (
                  <div
                    key={res.inventory_id || `${fac?.id || 'no-fac'}-${med.id}-${index}`}
                    style={{
                      background: isStale ? '#fffbeb' : '#ffffff',
                      borderRadius: '14px',
                      border: isStale ? '1px solid #fde68a' : '1px solid #e2e8f0',
                      padding: '20px',
                      boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '16px'
                    }}
                  >
                    {/* Left: Drug Details */}
                    <div style={{ minWidth: '240px', flex: '1 1 300px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>
                          {med.brand_name || 'Medicine'}
                        </span>
                        <span style={{ textTransform: 'capitalize', fontSize: '11px', background: '#f1f5f9', color: '#475569', padding: '2px 8px', borderRadius: '4px', fontWeight: 600 }}>
                          {med.form || 'tablet'}
                        </span>
                      </div>

                      <div style={{ fontSize: '13px', color: '#64748b', marginTop: '3px' }}>
                        {med.composition || med.generic_name} {med.strength ? `• ${med.strength}` : ''}
                      </div>

                      {/* Generic Alternative Callout */}
                      {(res.alternatives_count > 0 || inv.status === 'out_of_stock' || isUnknown) && (
                        <button
                          type="button"
                          onClick={() => setActiveAlternativesMed(med)}
                          style={{
                            background: '#f5f3ff',
                            border: '1px solid #ddd6fe',
                            color: '#6d28d9',
                            borderRadius: '6px',
                            padding: '3px 8px',
                            fontSize: '11px',
                            fontWeight: 600,
                            marginTop: '6px',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          <Sparkles size={12} color="#7c3aed" />
                          <span>
                            {res.alternatives_count > 0
                              ? `${t?.btn_view_alternatives || 'See Generic Substitutes'} (${res.alternatives_count})`
                              : (t?.btn_view_alternatives || 'See Generic Substitutes')}
                          </span>
                        </button>
                      )}
                    </div>

                    {/* Middle: Hospital / Facility Details */}
                    <div style={{ minWidth: '220px', flex: '1 1 260px' }}>
                      {fac ? (
                        <>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
                              {fac.name}
                            </span>
                            <span className={fac.type === 'govt_hospital' || fac.type === 'phc' ? 'badge-phc' : fac.type === 'jan_aushadhi' ? 'badge-janaushadhi' : 'badge-retail'}>
                              {getFacilityTypeLabel(fac.type)}
                            </span>
                            <span style={{ fontSize: '11px', background: '#eff6ff', color: '#1d4ed8', padding: '2px 7px', borderRadius: '6px', fontWeight: 700 }}>
                              ⭐ {fac.reliability_score ?? 90}% Trust
                            </span>
                          </div>

                          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <MapPin size={13} color="#0f766e" />
                            <span>{fac.address || (t?.loc_city || 'Bengaluru')}</span>
                            {res.distance_km !== null && res.distance_km !== undefined && (
                              <span style={{ fontWeight: 700, color: '#0f766e' }}>
                                • {res.distance_km < 1 ? `${Math.round(res.distance_km * 1000)}m` : `${res.distance_km.toFixed(1)}km`}
                              </span>
                            )}
                          </div>

                          <div style={{
                            fontSize: '11px',
                            color: isStale ? '#b45309' : res.freshness === 'aging' ? '#a16207' : '#059669',
                            marginTop: '4px',
                            fontWeight: 600
                          }}>
                            {res.freshness_label || 'Unknown'}
                            {exactUpdatedText && (
                              <span style={{ color: '#64748b', fontWeight: 500 }}>
                                {' '}• Updated: {exactUpdatedText}
                              </span>
                            )}
                          </div>
                        </>
                      ) : (
                        <div style={{ fontSize: '12px', color: '#64748b', fontStyle: 'italic' }}>
                          No pharmacy inventory reported yet for this medicine.
                        </div>
                      )}
                    </div>

                    {/* Right: Availability, Price & 4-Hour Hold Action */}
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '10px', minWidth: '180px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        {isUnknown ? (
                          <span style={{ background: '#f1f5f9', color: '#475569', padding: '4px 10px', borderRadius: '999px', fontSize: '12px', fontWeight: 700 }}>
                            ? Unknown
                          </span>
                        ) : isStale && inv.status !== 'out_of_stock' ? (
                          <span style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fcd34d', padding: '4px 10px', borderRadius: '999px', fontSize: '12px', fontWeight: 700 }}>
                            ⚠ Reported {inv.status === 'low' ? 'Low' : 'In Stock'} (Stale &gt;48h)
                          </span>
                        ) : (
                          <span className={inv.status === 'in_stock' ? 'badge-instock' : inv.status === 'low' ? 'badge-low' : 'badge-outofstock'}>
                            {inv.status === 'in_stock'
                              ? `● ${t?.status_in_stock || 'In Stock'} (${inv.quantity_hint || (t?.available_word || 'Available')})`
                              : inv.status === 'low'
                              ? `▲ ${t?.status_low || 'Low Stock'} (${inv.quantity_hint || (t?.few_left_word || 'Few left')})`
                              : `✕ ${t?.status_out || 'Out of Stock'}`}
                          </span>
                        )}

                        <span style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                          {inv.unit_price === 0 ? (t?.free_price || 'Free / ₹0') : (inv.unit_price !== null && inv.unit_price !== undefined ? `₹${inv.unit_price}` : '—')}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        {fac?.latitude && fac?.longitude && (
                          <a
                            href={`https://www.google.com/maps/dir/?api=1&destination=${fac.latitude},${fac.longitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-secondary"
                            style={{ padding: '6px 10px', fontSize: '12px', borderRadius: '8px' }}
                            title={t?.open_in_maps || 'Open in Google Maps'}
                          >
                            <Navigation size={13} color="#0f766e" />
                          </a>
                        )}

                        {fac?.phone && (
                          <a
                            href={`tel:${fac.phone}`}
                            className="btn-secondary"
                            style={{ padding: '6px 10px', fontSize: '12px', borderRadius: '8px' }}
                            title={t?.call_facility || 'Call Facility'}
                          >
                            <Phone size={13} color="#0f766e" />
                          </a>
                        )}

                        {fac?.id && (
                          <>
                            <button
                              type="button"
                              onClick={() => setActiveFeedbackItem(res)}
                              className="btn-secondary"
                              style={{ padding: '6px 10px', fontSize: '12px', borderRadius: '8px' }}
                              title="Verify availability / give feedback"
                            >
                              <ThumbsUp size={13} color="#059669" />
                            </button>

                            <button
                              type="button"
                              onClick={() => setActiveReportItem(res)}
                              className="btn-secondary"
                              style={{ padding: '6px 10px', fontSize: '12px', borderRadius: '8px' }}
                              title="Report incorrect availability"
                            >
                              <AlertOctagon size={13} color="#dc2626" />
                            </button>
                          </>
                        )}

                        <button
                          onClick={() => setActiveReservationItem(res)}
                          disabled={!isStocked}
                          className="btn-primary"
                          style={{
                            padding: '7px 14px',
                            fontSize: '12px',
                            borderRadius: '8px',
                            opacity: isStocked ? 1 : 0.5,
                            cursor: isStocked ? 'pointer' : 'not-allowed'
                          }}
                        >
                          <Ticket size={13} />
                          <span>{t?.btn_lock_pass || 'Lock 4-Hr Pass'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SEARCH RESULTS: DIAGNOSTIC SERVICES MODE */}
      {searchMode === 'services' && (
        <div>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '48px 0', color: '#64748b' }}>
              <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 8px', color: '#0f766e' }} />
              <div>{t?.loading_diag || 'Checking hospital lab & machine availability...'}</div>
            </div>
          ) : serviceResults.length === 0 ? (
            <div style={{
              background: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              padding: '48px 24px',
              textAlign: 'center'
            }}>
              <Microscope size={36} color="#0f766e" style={{ margin: '0 auto 12px' }} />
              <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
                {t?.empty_diag_title || 'No Diagnostic Tests Listed'}
              </h3>
              <p style={{ fontSize: '14px', color: '#64748b', maxWidth: '440px', margin: '8px auto 20px' }}>
                {t?.empty_diag_sub || 'Hospitals, PHCs, and diagnostic labs can register on the portal and toggle test availability so patients avoid travelling to facilities with broken machines.'}
              </p>
              <button
                onClick={onNavigateFacility}
                className="btn-primary"
                style={{ padding: '10px 20px', borderRadius: '10px' }}
              >
                <span>{t?.btn_register_lab_cta || 'Register Hospital or Diagnostic Lab'}</span>
                <ArrowRight size={15} />
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ fontSize: '13px', color: '#64748b', fontWeight: 600 }}>
                {t?.results_found_prefix || 'Found'} {serviceResults.length} {t?.results_found_diag_suffix || `hospital diagnostic service${serviceResults.length > 1 ? 's' : ''}:`}
              </div>

              {serviceResults.map((res, index) => {
                const fac = res.facility || {};
                const srv = res.service || {};

                return (
                  <div
                    key={res.id || `${fac.id}-${srv.id}-${index}`}
                    style={{
                      background: '#ffffff',
                      borderRadius: '14px',
                      border: '1px solid #e2e8f0',
                      padding: '20px',
                      boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '16px'
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>
                          {srv.name}
                        </span>
                        <span style={{ fontSize: '11px', background: '#f1f5f9', color: '#475569', padding: '2px 8px', borderRadius: '4px', fontWeight: 600 }}>
                          {srv.category || 'Pathology'}
                        </span>
                      </div>

                      <div style={{ fontSize: '13px', color: '#475569', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Building2 size={14} color="#0f766e" />
                        <span style={{ fontWeight: 700 }}>{fac.name}</span>
                        <span className={fac.type === 'govt_hospital' || fac.type === 'phc' ? 'badge-phc' : 'badge-retail'}>
                          {getFacilityTypeLabel(fac.type)}
                        </span>
                        {res.distance_km !== undefined && (
                          <span style={{ fontWeight: 700, color: '#0f766e' }}>
                            • {res.distance_km} {t?.km_away || 'km away'}
                          </span>
                        )}
                      </div>

                      <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                        {fac.address}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                      <div style={{ textAlign: 'right' }}>
                        <span className={res.available ? 'badge-instock' : 'badge-outofstock'}>
                          {res.available ? `● ${t?.status_operational || 'Operational / Available'}` : `✕ ${t?.status_machine_down || 'Machine Down'}`}
                        </span>
                        <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>
                          {srv.price === 0 ? (t?.free_price || 'Free / ₹0') : `₹${srv.price || 0}`}
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '6px' }}>
                        {fac.latitude && fac.longitude && (
                          <a
                            href={`https://www.google.com/maps/dir/?api=1&destination=${fac.latitude},${fac.longitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-secondary"
                            style={{ padding: '7px 12px', fontSize: '12px', borderRadius: '8px' }}
                          >
                            <Navigation size={13} color="#0f766e" />
                            <span>{t?.btn_directions_short || 'Directions'}</span>
                          </a>
                        )}

                        {fac.phone && (
                          <a
                            href={`tel:${fac.phone}`}
                            className="btn-secondary"
                            style={{ padding: '7px 12px', fontSize: '12px', borderRadius: '8px' }}
                          >
                            <Phone size={13} color="#0f766e" />
                            <span>{t?.btn_call_short || 'Call'}</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* RESERVATION MODAL */}
      {activeReservationItem && (
        <ReservationModal
          item={activeReservationItem}
          user={user}
          onUserLogin={onLoginClick}
          onClose={() => setActiveReservationItem(null)}
          onSuccess={() => {}}
          t={t}
        />
      )}

      {/* ALTERNATIVES MODAL */}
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

      {/* FEEDBACK MODAL (TRUST LOOP) */}
      {activeFeedbackItem?.facility && (
        <FeedbackModal
          facility={activeFeedbackItem.facility}
          reservation={null}
          onClose={() => setActiveFeedbackItem(null)}
          onSuccess={() => executeSearch(searchQuery, userLocation, searchMode, facilityType, inStockOnly)}
          t={t}
        />
      )}

      {/* REPORT INCORRECT AVAILABILITY MODAL */}
      {activeReportItem?.facility && (
        <ReportModal
          facility={activeReportItem.facility}
          medicine={activeReportItem.medicine}
          onClose={() => setActiveReportItem(null)}
          onSuccess={() => executeSearch(searchQuery, userLocation, searchMode, facilityType, inStockOnly)}
        />
      )}
    </div>
  );
}
