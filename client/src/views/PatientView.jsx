import React, { useState, useEffect } from 'react';
import { apiClient } from '../services/api';
import MapComponent from '../components/MapComponent';
import AlternativesModal from '../components/AlternativesModal';
import ReservationModal from '../components/ReservationModal';
import FeedbackModal from '../components/FeedbackModal';
import ReportModal from '../components/ReportModal';
import {
  Search, Mic, MicOff, MapPin, Navigation, Phone,
  Sparkles, RefreshCw, Pill, Ticket, Map as MapIcon,
  ArrowRight, Microscope, Building2, ThumbsUp, Flag, X, UserCheck
} from 'lucide-react';

export default function PatientView({
  t = {},
  currentLang,
  user,
  onLoginClick,
  onOpenAuth,
  onNavigateFacility,
  initialQuery = '',
  initialTab = 'medicines'
}) {
  const [searchMode, setSearchMode] = useState(initialTab || 'medicines'); // 'medicines' | 'services'
  const [searchQuery, setSearchQuery] = useState(initialQuery || '');
  const [facilityType, setFacilityType] = useState('');
  const [selectedFacilityFilter, setSelectedFacilityFilter] = useState(null);
  const [inStockOnly, setInStockOnly] = useState(false);

  const [facilitiesList, setFacilitiesList] = useState([]);
  const [results, setResults] = useState([]);
  const [serviceResults, setServiceResults] = useState([]);
  const [loading, setLoading] = useState(true);

  const [userLocation, setUserLocation] = useState({ latitude: 12.9716, longitude: 77.5946 });
  const [hasGpsLocation, setHasGpsLocation] = useState(false);
  const [showMap, setShowMap] = useState(false);

  const [suggestions, setSuggestions] = useState([]);
  const [isListening, setIsListening] = useState(false);

  // Modals state
  const [activeReservationItem, setActiveReservationItem] = useState(null);
  const [activeAlternativesMed, setActiveAlternativesMed] = useState(null);
  const [activeFeedbackFacility, setActiveFeedbackFacility] = useState(null);
  const [activeReportTarget, setActiveReportTarget] = useState(null);

  // Load immediately on mount (0ms delay), then asynchronously refine with GPS
  useEffect(() => {
    const defaultLoc = { latitude: 12.9716, longitude: 77.5946 };
    executeSearch(initialQuery || '', defaultLoc, searchMode, facilityType, inStockOnly, selectedFacilityFilter?.id);
    loadFacilitiesDirectory(defaultLoc);

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const loc = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
          setUserLocation(loc);
          setHasGpsLocation(true);
          executeSearch(initialQuery || '', loc, searchMode, facilityType, inStockOnly, selectedFacilityFilter?.id);
          loadFacilitiesDirectory(loc);
        },
        () => {},
        { timeout: 5000, enableHighAccuracy: false }
      );
    }
  }, [initialQuery]);

  const loadFacilitiesDirectory = async (loc = userLocation) => {
    try {
      const data = await apiClient.request(`/facilities/nearby?lat=${loc.latitude}&lng=${loc.longitude}`);
      setFacilitiesList(data.facilities || []);
    } catch {
      setFacilitiesList([]);
    }
  };

  const executeSearch = async (
    query,
    loc = userLocation,
    mode = searchMode,
    type = facilityType,
    stockOnly = inStockOnly,
    facId = selectedFacilityFilter?.id
  ) => {
    setLoading(true);
    try {
      if (mode === 'medicines') {
        const params = {
          lat: loc.latitude,
          lng: loc.longitude,
          ...(query ? { q: query.trim() } : {}),
          ...(type ? { type } : {}),
          ...(facId ? { facility_id: facId } : {}),
          ...(stockOnly ? { in_stock_only: 'true' } : {})
        };
        const data = await apiClient.searchMedicines(params);
        setResults(data.results || []);
      } else {
        const params = {
          lat: loc.latitude,
          lng: loc.longitude,
          ...(query ? { q: query.trim() } : {}),
          ...(type ? { type } : {}),
          ...(facId ? { facility_id: facId } : {})
        };
        const data = await apiClient.searchServices(params);
        setServiceResults(data.results || []);
      }
    } catch (err) {
      console.warn('Search error:', err);
      setResults([]);
      setServiceResults([]);
    } finally {
      setLoading(false);
    }
  };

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

  const handleVoiceSearch = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      alert('Voice search is not supported in this browser. Please type your search.');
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
      executeSearch(text, userLocation, searchMode, facilityType, inStockOnly, selectedFacilityFilter?.id);
    };
    recognition.start();
  };

  const handleFilterChange = (newType, newStock, newFac = selectedFacilityFilter) => {
    setFacilityType(newType);
    setInStockOnly(newStock);
    setSelectedFacilityFilter(newFac);
    executeSearch(searchQuery, userLocation, searchMode, newType, newStock, newFac?.id);
  };

  const handleTabSwitch = (mode) => {
    setSearchMode(mode);
    setSearchQuery('');
    setSuggestions([]);
    executeSearch('', userLocation, mode, facilityType, inStockOnly, selectedFacilityFilter?.id);
  };

  const getFacilityTypeLabel = (type) => {
    switch (type) {
      case 'govt_hospital': return t.type_govt_hospital_single || 'Govt Hospital';
      case 'phc': return t.type_phc_single || 'PHC Dispensary';
      case 'jan_aushadhi': return t.type_jan_aushadhi || 'Jan Aushadhi';
      case 'private_pharmacy': return t.type_chemist || 'Retail Chemist';
      case 'diagnostic_center': return t.type_diagnostic_single || 'Diagnostic Lab';
      default: return t.type_healthcare_center || 'Healthcare Center';
    }
  };

  const formatAmount = (price) => {
    if (price === null || price === undefined) return t.price_not_set || 'Price not set';
    if (price === 0) return t.free_amount || 'Free (₹0)';
    return `₹${price}`;
  };

  const locationLabel = hasGpsLocation
    ? (t.gps_location_label || 'Current Location (GPS)')
    : (t.default_location_label || 'Default Center');

  return (
    <div style={{ maxWidth: '1240px', margin: '0 auto', padding: '20px 16px' }}>
      {/* Context Banner: Staff Preview OR Public Citizen Account Prompt */}
      {user?.role === 'staff' ? (
        <div style={{
          background: '#eff6ff',
          border: '1px solid #bfdbfe',
          borderRadius: '12px',
          padding: '10px 16px',
          marginBottom: '16px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          fontSize: '13px',
          color: '#1e3a8a'
        }}>
          <div>
            <strong>{t.preview_public_prefix || 'Previewing Public Portal:'}</strong> {t.preview_public_body || 'Everything listed in your Hospital/Pharmacy inventory appears live to citizens below.'}
          </div>
          <button
            type="button"
            onClick={onNavigateFacility}
            className="btn-primary"
            style={{ padding: '6px 12px', fontSize: '12px', background: '#1e40af', borderColor: '#1e40af' }}
          >
            {t.return_facility_dashboard || '← Return to Facility Dashboard'}
          </button>
        </div>
      ) : !user && (
        <div style={{
          background: '#f0fdfa',
          border: '1px solid #99f6e4',
          borderRadius: '12px',
          padding: '10px 16px',
          marginBottom: '16px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          fontSize: '13px',
          color: '#115e59'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <UserCheck size={16} color="#0f766e" />
            <span>
              <strong>{t.open_access_prefix || 'Open Public Access:'}</strong> {t.open_access_body || 'Search all hospital & pharmacy stock anytime. Sign in with a Public Account to sync your 4-hour hold passes.'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onOpenAuth?.(true)}
            style={{
              background: '#0f766e',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              padding: '5px 12px',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            {t.create_public_account || 'Create Public Account'}
          </button>
        </div>
      )}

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
            {t.hero_title || 'Swasthya • Public Healthcare Availability'}
          </h1>
          <p style={{ fontSize: '14px', color: '#64748b', textAlign: 'center', marginBottom: '18px' }}>
            {t.hero_sub || 'Live medicine stock, generic alternatives, and hospital diagnostic machine availability across all registered facilities.'}
          </p>

          {/* Mode Switcher: Medicines vs Diagnostic Services */}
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
                flex: 1, padding: '7px 12px', borderRadius: '8px', border: 'none',
                background: searchMode === 'medicines' ? '#ffffff' : 'transparent',
                color: searchMode === 'medicines' ? '#0f766e' : '#64748b',
                fontWeight: searchMode === 'medicines' ? 700 : 500, fontSize: '13px', cursor: 'pointer',
                boxShadow: searchMode === 'medicines' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px'
              }}
            >
              <Pill size={15} />
              <span>{t.tab_medicines_stock || 'Medicines Stock'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleTabSwitch('services')}
              style={{
                flex: 1, padding: '7px 12px', borderRadius: '8px', border: 'none',
                background: searchMode === 'services' ? '#ffffff' : 'transparent',
                color: searchMode === 'services' ? '#0f766e' : '#64748b',
                fontWeight: searchMode === 'services' ? 700 : 500, fontSize: '13px', cursor: 'pointer',
                boxShadow: searchMode === 'services' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px'
              }}
            >
              <Microscope size={15} />
              <span>{t.tab_diagnostic_tests || 'Diagnostic Tests'}</span>
            </button>
          </div>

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
                    ? (t.search_placeholder || 'Search medicine, salt, symptom, or hospital/pharmacy name...')
                    : (t.search_srv_placeholder || 'Search diagnostic test (e.g. CBC, Blood Sugar, X-Ray, ECG)...')
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && executeSearch(searchQuery)}
                style={{
                  flex: 1, border: 'none', outline: 'none', padding: '10px 12px',
                  fontSize: '15px', fontWeight: 500, color: '#0f172a'
                }}
              />

              <button
                type="button"
                onClick={handleVoiceSearch}
                title={t.voice_search_title || 'Voice Search (English / Kannada / Hindi)'}
                style={{
                  background: isListening ? '#fee2e2' : '#f1f5f9',
                  border: 'none', color: isListening ? '#dc2626' : '#475569',
                  borderRadius: '8px', width: '38px', height: '38px',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer', marginRight: '6px'
                }}
              >
                {isListening ? <MicOff size={18} /> : <Mic size={18} />}
              </button>

              <button
                type="button"
                onClick={() => executeSearch(searchQuery)}
                className="btn-primary"
                style={{ padding: '9px 18px', borderRadius: '8px' }}
              >
                {t.search_btn || 'Search'}
              </button>
            </div>

            {suggestions.length > 0 && (
              <div style={{
                position: 'absolute', top: '100%', left: 0, right: 0,
                background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px',
                marginTop: '6px', boxShadow: '0 10px 25px rgba(0,0,0,0.1)', zIndex: 50, overflow: 'hidden'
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
                      padding: '10px 16px', borderBottom: '1px solid #f1f5f9', cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '13px'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = '#f8fafc'}
                    onMouseLeave={(e) => e.currentTarget.style.background = '#ffffff'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Pill size={14} color="#0f766e" />
                      <span style={{ fontWeight: 600, color: '#0f172a' }}>{s.brand_name || s.alias}</span>
                      {s.generic_name && <span style={{ color: '#64748b', fontSize: '12px' }}>({s.generic_name})</span>}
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
            display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
            gap: '10px', marginTop: '16px', fontSize: '13px'
          }}>
            <div style={{
              display: 'flex', alignItems: 'center', gap: '6px',
              background: '#f8fafc', border: '1px solid #e2e8f0', padding: '6px 12px',
              borderRadius: '8px', color: '#334155'
            }}>
              <MapPin size={14} color="#0f766e" />
              <span style={{ fontWeight: 600 }}>{locationLabel}</span>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {[
                { label: t.filter_all || 'All Facilities', val: '', stock: false },
                { label: t.type_govt_hospital || 'Govt Hospitals', val: 'govt_hospital', stock: inStockOnly },
                { label: t.type_phc || 'PHC Dispensaries', val: 'phc', stock: inStockOnly },
                { label: t.type_jan_aushadhi || 'Jan Aushadhi', val: 'jan_aushadhi', stock: inStockOnly },
                { label: t.type_chemist || 'Retail Chemist', val: 'private_pharmacy', stock: inStockOnly },
                { label: t.type_diagnostic || 'Diagnostic Labs', val: 'diagnostic_center', stock: inStockOnly }
              ].map((btn, i) => {
                const active = btn.val === '' ? (!facilityType && !inStockOnly && !selectedFacilityFilter) : facilityType === btn.val;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handleFilterChange(btn.val, btn.stock, btn.val === '' ? null : selectedFacilityFilter)}
                    style={{
                      padding: '5px 12px', borderRadius: '6px',
                      border: '1px solid ' + (active ? '#0f766e' : '#e2e8f0'),
                      background: active ? '#f0fdfa' : '#ffffff',
                      color: active ? '#0f766e' : '#475569',
                      fontWeight: 600, fontSize: '12px', cursor: 'pointer'
                    }}
                  >
                    {btn.label}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => handleFilterChange(facilityType, !inStockOnly)}
                style={{
                  padding: '5px 12px', borderRadius: '6px',
                  border: '1px solid ' + (inStockOnly ? '#0f766e' : '#e2e8f0'),
                  background: inStockOnly ? '#f0fdfa' : '#ffffff',
                  color: inStockOnly ? '#0f766e' : '#475569',
                  fontWeight: 600, fontSize: '12px', cursor: 'pointer'
                }}
              >
                {t.filter_in_stock_only || 'In Stock Only'}
              </button>

              <button
                type="button"
                onClick={() => setShowMap(!showMap)}
                style={{
                  padding: '5px 12px', borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  background: showMap ? '#0f766e' : '#ffffff',
                  color: showMap ? '#ffffff' : '#475569',
                  fontWeight: 600, fontSize: '12px', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: '4px'
                }}
              >
                <MapIcon size={13} />
                <span>{showMap ? (t.btn_hide_map || 'Hide Map') : (t.btn_view_map || 'View Map')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* REGISTERED HOSPITALS & PHARMACIES DIRECTORY STRIP */}
      {facilitiesList.length > 0 && (
        <div style={{ marginBottom: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
            <h2 style={{ fontSize: '14px', fontWeight: 800, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
              {t.registered_directory || 'Registered Hospitals & Pharmacies'} ({facilitiesList.length})
            </h2>
            {selectedFacilityFilter && (
              <button
                type="button"
                onClick={() => handleFilterChange(facilityType, inStockOnly, null)}
                style={{
                  background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '6px',
                  padding: '3px 10px', fontSize: '11px', fontWeight: 700, color: '#0f172a',
                  cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px'
                }}
              >
                <X size={12} />
                <span>{t.showing_filter_prefix || 'Showing:'} {selectedFacilityFilter.name} ({t.clear_filter || 'Clear Filter'})</span>
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: '12px', overflowX: 'auto', paddingBottom: '6px' }}>
            {facilitiesList.map(fac => {
              const isSelected = selectedFacilityFilter?.id === fac.id;
              return (
                <div
                  key={fac.id}
                  onClick={() => handleFilterChange(facilityType, inStockOnly, isSelected ? null : fac)}
                  style={{
                    minWidth: '240px',
                    maxWidth: '280px',
                    background: isSelected ? '#f0fdfa' : '#ffffff',
                    border: isSelected ? '2px solid #0f766e' : '1px solid #e2e8f0',
                    borderRadius: '12px',
                    padding: '12px 14px',
                    cursor: 'pointer',
                    flexShrink: 0,
                    boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                    <span style={{ fontWeight: 700, fontSize: '14px', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {fac.name}
                    </span>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#0f766e' }}>
                      {fac.distance_km}km
                    </span>
                  </div>
                  <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {getFacilityTypeLabel(fac.type)} • {fac.address}
                  </div>
                  <div style={{ display: 'flex', gap: '8px', marginTop: '8px', fontSize: '11px', fontWeight: 700 }}>
                    <span style={{ background: '#ecfdf5', color: '#065f46', padding: '2px 7px', borderRadius: '6px' }}>
                      {fac.medicine_count || 0} {t.medicines_label || 'Medicines'}
                    </span>
                    <span style={{ background: '#eff6ff', color: '#1e40af', padding: '2px 7px', borderRadius: '6px' }}>
                      {fac.service_count || 0} {t.tests_label || 'Tests'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MAP VIEW */}
      {showMap && (
        <div style={{
          height: '340px', background: '#ffffff', borderRadius: '16px',
          border: '1px solid #e2e8f0', marginBottom: '20px', overflow: 'hidden',
          boxShadow: '0 2px 8px rgba(15, 23, 42, 0.05)'
        }}>
          <MapComponent
            facilities={results.length > 0
              ? results.map(r => ({
                ...r.facility,
                status: r.inventory?.status
              }))
              : facilitiesList.map(f => ({ ...f, status: 'in_stock' }))}
            userLocation={userLocation}
            onSelectFacility={(item) => {
              const fac = item.facility || item;
              if (fac?.id) handleFilterChange(facilityType, inStockOnly, fac);
            }}
          />
        </div>
      )}

      {/* SEARCH RESULTS: MEDICINES MODE */}
      {searchMode === 'medicines' && (
        <div>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '48px 0', color: '#64748b' }}>
              <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 8px', color: '#0f766e' }} />
              <div>{t.checking_stock || 'Checking live hospital & pharmacy stock...'}</div>
            </div>
          ) : results.length === 0 ? (
            <div style={{
              background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0',
              padding: '48px 24px', textAlign: 'center', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05)'
            }}>
              <div style={{
                width: '56px', height: '56px', background: '#f0fdfa', color: '#0f766e',
                borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                margin: '0 auto 16px'
              }}>
                <Pill size={28} />
              </div>
              <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
                {searchQuery ? `${t.empty_search_title || 'No matching stock found for'} "${searchQuery}"` : (t.empty_medicines_title || 'No Medicines Listed Yet')}
              </h3>
              <p style={{ fontSize: '14px', color: '#64748b', maxWidth: '460px', margin: '8px auto 20px' }}>
                {searchQuery
                  ? (t.empty_search_sub || 'Try another medicine name or salt, or clear active facility filters.')
                  : (t.empty_medicines_sub || 'Registered hospitals and pharmacies can add medicines and prices in the Facility Portal — everything listed will immediately appear here to all public citizens.')}
              </p>

              <button onClick={onNavigateFacility} className="btn-primary" style={{ padding: '10px 20px', borderRadius: '10px' }}>
                <span>{t.list_stock_cta || 'Hospital or Pharmacy Staff? List Stock Now'}</span>
                <ArrowRight size={15} />
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ fontSize: '13px', color: '#64748b', fontWeight: 600 }}>
                {t.showing_filter_prefix || 'Showing:'} {results.length} {t.showing_listings || 'verified medicine listings across public & private facilities:'}
              </div>

              {results.map((res, index) => {
                const fac = res.facility || {};
                const med = res.medicine || {};
                const inv = res.inventory || res;
                const isStocked = inv.status === 'in_stock' || inv.status === 'low';
                const priceVal = inv.unit_price ?? med.price ?? null;

                return (
                  <div
                    key={res.inventory_id || `${fac.id}-${med.id}-${index}`}
                    style={{
                      background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0',
                      padding: '20px', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
                      display: 'flex', flexWrap: 'wrap', alignItems: 'center',
                      justifyContent: 'space-between', gap: '16px'
                    }}
                  >
                    {/* Left: Drug Details */}
                    <div style={{ minWidth: '240px', flex: '1 1 280px' }}>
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

                      {res.alternatives_count > 0 && (
                        <button
                          type="button"
                          onClick={() => setActiveAlternativesMed(med)}
                          style={{
                            background: '#f5f3ff', border: '1px solid #ddd6fe', color: '#6d28d9',
                            borderRadius: '6px', padding: '3px 8px', fontSize: '11px', fontWeight: 600,
                            marginTop: '6px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px'
                          }}
                        >
                          <Sparkles size={12} color="#7c3aed" />
                          <span>{t.btn_view_alternatives || 'See Generic Equivalents'} ({res.alternatives_count})</span>
                        </button>
                      )}
                    </div>

                    {/* Middle: Hospital / Facility Details */}
                    <div style={{ minWidth: '220px', flex: '1 1 260px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>{fac.name}</span>
                        <span className={fac.type === 'govt_hospital' || fac.type === 'phc' ? 'badge-phc' : fac.type === 'jan_aushadhi' ? 'badge-janaushadhi' : 'badge-retail'}>
                          {getFacilityTypeLabel(fac.type)}
                        </span>
                      </div>

                      <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <MapPin size={13} color="#0f766e" />
                        <span>{fac.address || 'Location verified'}</span>
                        {res.distance_km !== undefined && (
                          <span style={{ fontWeight: 700, color: '#0f766e' }}>
                            • {res.distance_km < 1 ? `${Math.round(res.distance_km * 1000)}m` : `${res.distance_km.toFixed(1)}km`}
                          </span>
                        )}
                      </div>

                      <div style={{ fontSize: '11px', color: '#059669', marginTop: '4px', fontWeight: 600 }}>
                        {res.freshness_label || (t.verified_label || 'Verified')} {fac.reliability_score ? `• ★ ${fac.reliability_score}% ${t.reliability_label || 'Reliability'}` : ''}
                      </div>
                    </div>

                    {/* Right: Availability, Amount & Actions */}
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '10px', minWidth: '210px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span className={inv.status === 'in_stock' ? 'badge-instock' : inv.status === 'low' ? 'badge-low' : 'badge-outofstock'}>
                          {inv.status === 'in_stock'
                            ? `● ${t.status_in_stock || 'In Stock'} (${inv.quantity_hint || (t.available_short || 'Available')})`
                            : inv.status === 'low'
                            ? `▲ ${t.status_low || 'Low Stock'} (${inv.quantity_hint || (t.few_left_short || 'Few left')})`
                            : `✕ ${t.status_out || 'Out of Stock'}`}
                        </span>

                        <span style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                          {formatAmount(priceVal)}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {fac.latitude && fac.longitude && (
                          <a
                            href={`https://www.google.com/maps/dir/?api=1&destination=${fac.latitude},${fac.longitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-secondary"
                            style={{ padding: '6px 9px', fontSize: '12px', borderRadius: '8px' }}
                            title="Open in Google Maps"
                          >
                            <Navigation size={13} color="#0f766e" />
                          </a>
                        )}

                        {fac.phone && (
                          <a
                            href={`tel:${fac.phone}`}
                            className="btn-secondary"
                            style={{ padding: '6px 9px', fontSize: '12px', borderRadius: '8px' }}
                            title="Call Facility"
                          >
                            <Phone size={13} color="#0f766e" />
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => setActiveFeedbackFacility(fac)}
                          className="btn-secondary"
                          style={{ padding: '6px 9px', fontSize: '12px', borderRadius: '8px' }}
                          title="Verify Stock Availability"
                        >
                          <ThumbsUp size={13} color="#059669" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setActiveReportTarget({ facility: fac, medicine: med })}
                          className="btn-secondary"
                          style={{ padding: '6px 9px', fontSize: '12px', borderRadius: '8px' }}
                          title="Report Inaccurate Stock"
                        >
                          <Flag size={13} color="#dc2626" />
                        </button>

                        <button
                          onClick={() => setActiveReservationItem(res)}
                          disabled={!isStocked}
                          className="btn-primary"
                          style={{
                            padding: '7px 14px', fontSize: '12px', borderRadius: '8px',
                            opacity: isStocked ? 1 : 0.5, cursor: isStocked ? 'pointer' : 'not-allowed'
                          }}
                        >
                          <Ticket size={13} />
                          <span>{t.btn_reserve || 'Lock 4-Hr Pass'}</span>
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
              <div>{t.checking_labs || 'Checking hospital lab & machine availability...'}</div>
            </div>
          ) : serviceResults.length === 0 ? (
            <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '48px 24px', textAlign: 'center' }}>
              <Microscope size={36} color="#0f766e" style={{ margin: '0 auto 12px' }} />
              <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>{t.empty_tests_title || 'No Diagnostic Tests Listed Yet'}</h3>
              <p style={{ fontSize: '14px', color: '#64748b', maxWidth: '440px', margin: '8px auto 20px' }}>
                {t.empty_tests_sub || 'Hospitals, PHCs, and diagnostic labs can publish diagnostic tests, operational status, and fee amounts in the Facility Portal.'}
              </p>
              <button onClick={onNavigateFacility} className="btn-primary" style={{ padding: '10px 20px', borderRadius: '10px' }}>
                <span>{t.register_lab_cta || 'Register Hospital or Diagnostic Lab'}</span>
                <ArrowRight size={15} />
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ fontSize: '13px', color: '#64748b', fontWeight: 600 }}>
                {t.showing_filter_prefix || 'Showing:'} {serviceResults.length} {t.showing_services || 'diagnostic services:'}
              </div>

              {serviceResults.map((res, index) => {
                const fac = res.facility || {};
                const srv = res.service || {};

                return (
                  <div
                    key={res.id || `${fac.id}-${srv.id}-${index}`}
                    style={{
                      background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0',
                      padding: '20px', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
                      display: 'flex', flexWrap: 'wrap', alignItems: 'center',
                      justifyContent: 'space-between', gap: '16px'
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>{srv.name}</span>
                        <span style={{ fontSize: '11px', background: '#f1f5f9', color: '#475569', padding: '2px 8px', borderRadius: '4px', fontWeight: 600 }}>
                          {srv.category || 'Pathology'}
                        </span>
                      </div>

                      <div style={{ fontSize: '13px', color: '#475569', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <Building2 size={14} color="#0f766e" />
                        <span style={{ fontWeight: 700 }}>{fac.name}</span>
                        <span className={fac.type === 'govt_hospital' || fac.type === 'phc' ? 'badge-phc' : 'badge-retail'}>
                          {getFacilityTypeLabel(fac.type)}
                        </span>
                        {res.distance_km !== undefined && (
                          <span style={{ fontWeight: 700, color: '#0f766e' }}>• {res.distance_km} km away</span>
                        )}
                      </div>

                      <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>{fac.address}</div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                      <div style={{ textAlign: 'right' }}>
                        <span className={res.available ? 'badge-instock' : 'badge-outofstock'}>
                          {res.available ? `● ${t.operational_available || 'Operational / Available'}` : `✕ ${t.machine_down || 'Machine Down'}`}
                        </span>
                        <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>
                          {res.price === 0 ? (t.free_amount || 'Free (₹0)') : `₹${res.price ?? 0}`}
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
                            <span>{t.btn_directions || 'Directions'}</span>
                          </a>
                        )}

                        {fac.phone && (
                          <a
                            href={`tel:${fac.phone}`}
                            className="btn-secondary"
                            style={{ padding: '7px 12px', fontSize: '12px', borderRadius: '8px' }}
                          >
                            <Phone size={13} color="#0f766e" />
                            <span>{t.btn_call || 'Call'}</span>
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

      {/* MODALS */}
      {activeReservationItem && (
        <ReservationModal
          item={activeReservationItem}
          user={user}
          onUserLogin={onLoginClick}
          onClose={() => setActiveReservationItem(null)}
          onSuccess={() => executeSearch(searchQuery)}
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

      {activeFeedbackFacility && (
        <FeedbackModal
          facility={activeFeedbackFacility}
          onClose={() => setActiveFeedbackFacility(null)}
          onSuccess={() => {
            executeSearch(searchQuery);
            loadFacilitiesDirectory();
          }}
          t={t}
        />
      )}

      {activeReportTarget && (
        <ReportModal
          facility={activeReportTarget.facility}
          medicine={activeReportTarget.medicine}
          onClose={() => setActiveReportTarget(null)}
          onSuccess={() => executeSearch(searchQuery)}
        />
      )}
    </div>
  );
}
