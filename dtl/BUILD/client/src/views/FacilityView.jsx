import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { apiClient } from '../services/api';
import {
  Building2, Search, Plus, Trash2, CheckCircle2, Clock,
  AlertTriangle, Upload, RefreshCw, MapPin, Phone,
  Ticket, Check, X, ArrowRight, Eye, ShieldCheck, FileSpreadsheet,
  Activity, Stethoscope, Microscope, Sparkles
} from 'lucide-react';

export default function FacilityView({ t, user, onUserLogin }) {
  // Auth State
  const [authTab, setAuthTab] = useState('login'); // 'login' | 'register'
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState(null);

  // Registration Form State
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [facilityName, setFacilityName] = useState('');
  const [facilityType, setFacilityType] = useState('govt_hospital');
  const [facilityAddress, setFacilityAddress] = useState('');
  const [facilityPhone, setFacilityPhone] = useState('');
  const [facilityLat, setFacilityLat] = useState('');
  const [facilityLng, setFacilityLng] = useState('');
  const [geoDetecting, setGeoDetecting] = useState(false);
  const [geoMessage, setGeoMessage] = useState('');

  // Logged-in Facility State
  const [activeFacility, setActiveFacility] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [diagnosticServices, setDiagnosticServices] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [inventoryLoading, setInventoryLoading] = useState(false);
  const [searchFilter, setSearchFilter] = useState('');
  const [activeTab, setActiveTab] = useState('inventory'); // 'inventory' | 'diagnostics' | 'holds' | 'settings'

  // Quick Dispense Desk State
  const [pickupCodeInput, setPickupCodeInput] = useState('');
  const [dispenseStatus, setDispenseStatus] = useState(null);

  // Add Medicine Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [catalogMedicines, setCatalogMedicines] = useState([]);
  const [selectedCatalogMed, setSelectedCatalogMed] = useState(null);
  const [isCustomMed, setIsCustomMed] = useState(false);
  const [customBrand, setCustomBrand] = useState('');
  const [customGeneric, setCustomGeneric] = useState('');
  const [customForm, setCustomForm] = useState('tablet');
  const [newMedStatus, setNewMedStatus] = useState('in_stock');
  const [newMedQty, setNewMedQty] = useState('50');
  const [newMedPrice, setNewMedPrice] = useState('25');
  const [newMedBatch, setNewMedBatch] = useState('');
  const [savingMed, setSavingMed] = useState(false);

  // Add Diagnostic Service Modal State
  const [showAddServiceModal, setShowAddServiceModal] = useState(false);
  const [newServiceName, setNewServiceName] = useState('');
  const [newServiceCategory, setNewServiceCategory] = useState('Pathology');
  const [newServicePrice, setNewServicePrice] = useState('0');
  const [newServiceAvailable, setNewServiceAvailable] = useState(true);
  const [savingService, setSavingService] = useState(false);

  // Excel / CSV Upload State
  const [excelUploading, setExcelUploading] = useState(false);
  const [excelMessage, setExcelMessage] = useState(null);

  // Load facility & data on mount or user change
  useEffect(() => {
    if (user && user.role === 'staff') {
      loadProfileAndData();
    }
  }, [user]);

  const loadProfileAndData = async () => {
    setInventoryLoading(true);
    try {
      const profile = await apiClient.getProfile();
      if (profile.facilities && profile.facilities.length > 0) {
        const fac = profile.facilities[0];
        setActiveFacility(fac);
        await refreshAllData(fac.id);
      }
    } catch (err) {
      console.error('Error loading facility profile:', err);
    } finally {
      setInventoryLoading(false);
    }
  };

  const refreshAllData = async (facilityId) => {
    try {
      const invData = await apiClient.getFacilityInventory(facilityId);
      setInventory(invData.items || []);

      const srvData = await apiClient.getFacilityServices(facilityId);
      setDiagnosticServices(srvData.services || []);

      const resData = await apiClient.getFacilityReservations(facilityId);
      setReservations(resData.reservations || []);
    } catch (err) {
      console.error('Error refreshing facility data:', err);
    }
  };

  // Login Handler
  const handleLogin = async (e) => {
    e.preventDefault();
    if (!loginIdentifier.trim() || !loginPassword) {
      setAuthError('Please enter username/email and password.');
      return;
    }
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await apiClient.login(loginIdentifier.trim().toLowerCase(), loginPassword, 'staff');
      if (onUserLogin) onUserLogin(res.user);
      if (res.facilities && res.facilities.length > 0) {
        setActiveFacility(res.facilities[0]);
        await refreshAllData(res.facilities[0].id);
      }
    } catch (err) {
      setAuthError(err.message || 'Login failed. Please check credentials.');
    } finally {
      setAuthLoading(false);
    }
  };

  // GPS Detection for Registration
  const handleDetectGPS = () => {
    setGeoDetecting(true);
    setGeoMessage('Detecting facility location...');
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setFacilityLat(pos.coords.latitude.toFixed(6));
          setFacilityLng(pos.coords.longitude.toFixed(6));
          setGeoMessage(`✓ Device GPS captured (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`);
          setGeoDetecting(false);
        },
        async () => {
          if (facilityAddress.trim()) {
            try {
              const geo = await apiClient.geocode(facilityAddress.trim());
              setFacilityLat(geo.latitude.toFixed(6));
              setFacilityLng(geo.longitude.toFixed(6));
              setGeoMessage(`✓ Geocoded from address (${geo.latitude.toFixed(4)}, ${geo.longitude.toFixed(4)})`);
            } catch {
              setFacilityLat('12.971600');
              setFacilityLng('77.594600');
              setGeoMessage('✓ Set default Bengaluru coordinates');
            }
          } else {
            setFacilityLat('12.971600');
            setFacilityLng('77.594600');
            setGeoMessage('✓ Set default coordinates');
          }
          setGeoDetecting(false);
        },
        { timeout: 5000, enableHighAccuracy: false }
      );
    } else {
      setFacilityLat('12.971600');
      setFacilityLng('77.594600');
      setGeoDetecting(false);
    }
  };

  // Register Handler
  const handleRegister = async (e) => {
    e.preventDefault();
    if (!regUsername.trim() || !regPassword || !facilityName.trim() || !facilityAddress.trim()) {
      setAuthError('Please complete all required fields.');
      return;
    }
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await apiClient.register({
        username: regUsername.trim().toLowerCase(),
        password: regPassword,
        name: regName.trim() || facilityName.trim(),
        email: regEmail.trim().toLowerCase() || undefined,
        phone: regPhone.trim() || facilityPhone.trim(),
        role: 'staff',
        facilityName: facilityName.trim(),
        facilityType: facilityType,
        facilityAddress: facilityAddress.trim(),
        facilityPhone: facilityPhone.trim() || regPhone.trim(),
        facilityLat: facilityLat ? parseFloat(facilityLat) : 12.9716,
        facilityLng: facilityLng ? parseFloat(facilityLng) : 77.5946
      });

      if (onUserLogin) onUserLogin(res.user);
      if (res.facilities && res.facilities.length > 0) {
        setActiveFacility(res.facilities[0]);
        await refreshAllData(res.facilities[0].id);
      }
    } catch (err) {
      setAuthError(err.message || 'Registration failed. Please choose another username.');
    } finally {
      setAuthLoading(false);
    }
  };

  // Dispense / Process Code at Desk
  const handleDispenseCode = async (e, directCode = null) => {
    if (e && e.preventDefault) e.preventDefault();
    const code = (directCode || pickupCodeInput || '').trim().toUpperCase();
    if (!code) return;
    setDispenseStatus(null);
    try {
      const res = await apiClient.collectReservation('code', code);
      setDispenseStatus({ success: true, message: res.message || `Code [ ${code} ] verified & processed successfully!` });
      setPickupCodeInput('');
      if (activeFacility) refreshAllData(activeFacility.id);
    } catch (err) {
      setDispenseStatus({ success: false, message: err.message || 'Invalid or expired pickup code' });
    }
  };

  // 1-Click Medicine Stock Status Switcher
  const handleToggleStockStatus = async (medicineId, currentStatus, quantity) => {
    if (!activeFacility) return;
    const nextStatus = currentStatus === 'in_stock' ? 'low' : currentStatus === 'low' ? 'out_of_stock' : 'in_stock';
    try {
      await apiClient.updateStock(activeFacility.id, medicineId, nextStatus, quantity);
      setInventory(prev => prev.map(item => item.medicine_id === medicineId ? { ...item, status: nextStatus, freshness: 'fresh' } : item));
    } catch (err) {
      alert('Failed to update status: ' + err.message);
    }
  };

  // 1-Click Diagnostic Service Toggle (Available ↔ Machine Down)
  const handleToggleService = async (serviceId, currentAvailable, currentPrice) => {
    if (!activeFacility) return;
    const nextAvailable = !currentAvailable;
    try {
      await apiClient.updateFacilityService(activeFacility.id, serviceId, nextAvailable, currentPrice);
      setDiagnosticServices(prev => prev.map(s => s.service_id === serviceId ? { ...s, available: nextAvailable } : s));
    } catch (err) {
      alert('Failed to update service: ' + err.message);
    }
  };

  // Delete Medicine from Inventory
  const handleDeleteMedicine = async (medicineId, brandName) => {
    if (!activeFacility) return;
    if (!window.confirm(`Remove ${brandName} from facility stock?`)) return;
    try {
      await apiClient.deleteInventoryItem(activeFacility.id, medicineId);
      setInventory(prev => prev.filter(i => i.medicine_id !== medicineId));
    } catch (err) {
      alert('Failed to delete item: ' + err.message);
    }
  };

  // Open Add Medicine Modal
  const handleOpenAddModal = async () => {
    setShowAddModal(true);
    setSelectedCatalogMed(null);
    setIsCustomMed(false);
    setCustomBrand('');
    setCustomGeneric('');
    try {
      const res = await apiClient.getAllMedicines();
      setCatalogMedicines(res.medicines || []);
    } catch (err) {
      console.warn('Error fetching catalog:', err);
    }
  };

  // Save Medicine
  const handleSaveMedicine = async (e) => {
    e.preventDefault();
    if (!activeFacility) return;
    setSavingMed(true);
    try {
      let payload = {
        status: newMedStatus,
        quantity: parseInt(newMedQty, 10) || 50,
        unit_price: parseFloat(newMedPrice) || 25,
        batch_number: newMedBatch.trim() || undefined
      };

      if (isCustomMed || !selectedCatalogMed) {
        if (!customBrand.trim()) {
          alert('Please enter medicine name');
          setSavingMed(false);
          return;
        }
        payload.brand_name = customBrand.trim();
        payload.generic_name = customGeneric.trim() || customBrand.trim();
        payload.composition = customGeneric.trim() || customBrand.trim();
        payload.form = customForm;
      } else {
        payload.medicine_id = selectedCatalogMed.id;
      }

      await apiClient.addInventoryItem(activeFacility.id, payload);
      setShowAddModal(false);
      await refreshAllData(activeFacility.id);
    } catch (err) {
      alert(err.message || 'Failed to save medicine');
    } finally {
      setSavingMed(false);
    }
  };

  // Save Custom Diagnostic Service
  const handleSaveService = async (e) => {
    e.preventDefault();
    if (!activeFacility || !newServiceName.trim()) return;
    setSavingService(true);
    try {
      await apiClient.addFacilityService(activeFacility.id, {
        name: newServiceName.trim(),
        category: newServiceCategory.trim() || 'General',
        price: parseFloat(newServicePrice) || 0,
        available: newServiceAvailable
      });
      setShowAddServiceModal(false);
      setNewServiceName('');
      await refreshAllData(activeFacility.id);
    } catch (err) {
      alert(err.message || 'Failed to add diagnostic service');
    } finally {
      setSavingService(false);
    }
  };

  // Confirm All Stock Fresh (Weekly Routine)
  const handleConfirmAllFresh = async () => {
    if (!activeFacility) return;
    try {
      const res = await apiClient.bulkUpdate(activeFacility.id, { confirmAllUnchanged: true });
      alert(res.message || 'All drug stock timestamps verified fresh!');
      refreshAllData(activeFacility.id);
    } catch (err) {
      alert(err.message || 'Confirmation failed');
    }
  };

  // Excel / CSV File Drop
  const handleExcelUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file || !activeFacility) return;
    setExcelUploading(true);
    setExcelMessage(null);

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        const rawJson = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });

        const rows = rawJson.map(r => ({
          brand_name: r['Medicine Name'] || r['Brand Name'] || r['Medicine'] || r['brand_name'] || '',
          quantity: r['Quantity'] || r['Qty'] || r['quantity'] || 50,
          status: (r['Status'] || r['status'] || 'in_stock').toLowerCase(),
          unit_price: r['Price'] || r['MRP'] || r['unit_price'] || 20
        })).filter(r => r.brand_name);

        if (rows.length === 0) {
          throw new Error('No valid medicine rows found in spreadsheet.');
        }

        const res = await apiClient.importStockCsv(activeFacility.id, rows);
        setExcelMessage(`✓ Successfully imported ${res.imported || rows.length} medicines!`);
        refreshAllData(activeFacility.id);
      } catch (err) {
        setExcelMessage('Upload failed: ' + err.message);
      } finally {
        setExcelUploading(false);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // Filtered inventory list
  const filteredInventory = inventory.filter(item => {
    if (!searchFilter.trim()) return true;
    const q = searchFilter.toLowerCase();
    return (
      item.brand_name?.toLowerCase().includes(q) ||
      item.generic_name?.toLowerCase().includes(q) ||
      item.composition?.toLowerCase().includes(q)
    );
  });

  // Helper for facility type label
  const getFacilityTypeLabel = (type) => {
    switch (type) {
      case 'govt_hospital': return t?.fac_govt_hospital || 'Government Hospital';
      case 'phc': return t?.fac_phc || 'Primary Health Centre (PHC)';
      case 'jan_aushadhi': return t?.fac_jan_aushadhi || 'Jan Aushadhi Kendra';
      case 'private_pharmacy': return t?.fac_retail || 'Retail Chemist';
      case 'diagnostic_center': return t?.fac_diagnostic || 'Diagnostic & Lab Center';
      default: return t?.fac_center || 'Healthcare Facility';
    }
  };

  // ----------------------------------------------------------------------
  // VIEW: NOT LOGGED IN (CLEAN AUTH & ONBOARDING)
  // ----------------------------------------------------------------------
  if (!user || user.role !== 'staff') {
    return (
      <div style={{ maxWidth: '540px', margin: '40px auto', padding: '0 16px' }}>
        <div style={{
          background: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 4px 12px rgba(15, 23, 42, 0.05)',
          overflow: 'hidden'
        }}>
          {/* Card Header */}
          <div style={{ padding: '24px 24px 16px', borderBottom: '1px solid #f1f5f9', textAlign: 'center' }}>
            <div style={{
              width: '48px',
              height: '48px',
              background: '#f0fdfa',
              color: '#0f766e',
              borderRadius: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 12px'
            }}>
              <Building2 size={24} />
            </div>
            <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>
              {t?.nav_facility_portal || 'Pharmacy & Hospital Portal'}
            </h2>
            <p style={{ fontSize: '13px', color: '#64748b', marginTop: '4px' }}>
              {t?.fac_portal_sub || 'Manage hospital dispensary stock, diagnostic test operational status, and verify patient 6-digit pickup passes.'}
            </p>

            {/* Tab Switcher */}
            <div style={{
              display: 'flex',
              background: '#f1f5f9',
              borderRadius: '8px',
              padding: '3px',
              marginTop: '16px',
              border: '1px solid #e2e8f0'
            }}>
              <button
                type="button"
                onClick={() => { setAuthTab('login'); setAuthError(null); }}
                style={{
                  flex: 1,
                  padding: '7px',
                  borderRadius: '6px',
                  border: 'none',
                  background: authTab === 'login' ? '#ffffff' : 'transparent',
                  color: authTab === 'login' ? '#0f766e' : '#64748b',
                  fontWeight: authTab === 'login' ? 700 : 500,
                  fontSize: '13px',
                  cursor: 'pointer',
                  boxShadow: authTab === 'login' ? '0 1px 3px rgba(0,0,0,0.06)' : 'none'
                }}
              >
                {t?.fac_tab_signin || 'Sign In'}
              </button>
              <button
                type="button"
                onClick={() => { setAuthTab('register'); setAuthError(null); }}
                style={{
                  flex: 1,
                  padding: '7px',
                  borderRadius: '6px',
                  border: 'none',
                  background: authTab === 'register' ? '#ffffff' : 'transparent',
                  color: authTab === 'register' ? '#0f766e' : '#64748b',
                  fontWeight: authTab === 'register' ? 700 : 500,
                  fontSize: '13px',
                  cursor: 'pointer',
                  boxShadow: authTab === 'register' ? '0 1px 3px rgba(0,0,0,0.06)' : 'none'
                }}
              >
                {t?.fac_tab_register || 'Register Hospital / Pharmacy'}
              </button>
            </div>
          </div>

          {/* Form Area */}
          <div style={{ padding: '24px' }}>
            {authError && (
              <div style={{
                background: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#991b1b',
                padding: '10px 14px',
                borderRadius: '8px',
                fontSize: '13px',
                marginBottom: '16px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                <AlertTriangle size={16} />
                <span>{authError}</span>
              </div>
            )}

            {authTab === 'login' ? (
              /* SIGN IN FORM */
              <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                    {t?.fac_label_identifier || 'Username or Email'}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. jayanagar_hospital or staff@karnataka.gov.in"
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    className="input-field"
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                    {t?.fac_label_password || 'Password'}
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="input-field"
                  />
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="btn-primary"
                  style={{ width: '100%', padding: '11px', marginTop: '6px' }}
                >
                  {authLoading ? (t?.fac_signing_in || 'Signing In...') : (t?.fac_btn_signin || 'Sign In to Facility Portal')}
                </button>
              </form>
            ) : (
              /* REGISTER NEW HOSPITAL / PHARMACY FORM */
              <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', textTransform: 'uppercase', marginBottom: '4px' }}>
                    1. Staff / Administrator Details
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <input
                      type="text"
                      required
                      placeholder="Doctor / Staff Name"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      className="input-field"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Username (min 3 chars)"
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      className="input-field"
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <div>
                    <input
                      type="password"
                      required
                      placeholder="Password (min 6 chars)"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <input
                      type="tel"
                      required
                      placeholder="Mobile Phone"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      className="input-field"
                    />
                  </div>
                </div>

                <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '10px' }}>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', textTransform: 'uppercase', marginBottom: '4px' }}>
                    2. Healthcare Facility Type & Location
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Facility Name (e.g. Jayanagar General Hospital / Mallathahalli PHC)"
                    value={facilityName}
                    onChange={(e) => setFacilityName(e.target.value)}
                    className="input-field"
                    style={{ marginBottom: '8px' }}
                  />

                  <select
                    value={facilityType}
                    onChange={(e) => setFacilityType(e.target.value)}
                    className="input-field"
                    style={{ marginBottom: '8px' }}
                  >
                    <option value="govt_hospital">🏥 Government Hospital / District Hospital</option>
                    <option value="phc">🏥 Primary Health Centre (PHC) / CHC Dispensary</option>
                    <option value="jan_aushadhi">💊 Pradhan Mantri Jan Aushadhi Kendra</option>
                    <option value="private_pharmacy">🏪 Retail Pharmacy & Chemist</option>
                    <option value="diagnostic_center">🔬 Public Diagnostic & Pathology Lab</option>
                  </select>

                  <input
                    type="text"
                    required
                    placeholder="Complete Address, Ward, Pincode"
                    value={facilityAddress}
                    onChange={(e) => setFacilityAddress(e.target.value)}
                    className="input-field"
                    style={{ marginBottom: '8px' }}
                  />
                </div>

                {/* Location Detection */}
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <span style={{ fontSize: '12px', fontWeight: 600, color: '#475569' }}>
                      GPS Coordinates (for Patient Proximity & Directions)
                    </span>
                    <button
                      type="button"
                      onClick={handleDetectGPS}
                      disabled={geoDetecting}
                      style={{
                        background: '#f0fdfa',
                        border: '1px solid #99f6e4',
                        color: '#0f766e',
                        borderRadius: '6px',
                        padding: '4px 8px',
                        fontSize: '11px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <MapPin size={12} />
                      <span>{geoDetecting ? 'Detecting...' : '📍 Use Current GPS'}</span>
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <input
                      type="text"
                      placeholder="Latitude (e.g. 12.9298)"
                      value={facilityLat}
                      onChange={(e) => setFacilityLat(e.target.value)}
                      className="input-field"
                    />
                    <input
                      type="text"
                      placeholder="Longitude (e.g. 77.5838)"
                      value={facilityLng}
                      onChange={(e) => setFacilityLng(e.target.value)}
                      className="input-field"
                    />
                  </div>
                  {geoMessage && (
                    <div style={{ fontSize: '11px', color: '#0f766e', marginTop: '4px', fontWeight: 500 }}>
                      {geoMessage}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="btn-primary"
                  style={{ width: '100%', padding: '11px', marginTop: '6px' }}
                >
                  {authLoading ? 'Registering...' : 'Register Facility & Start Managing'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------------------------
  // VIEW: LOGGED IN HOSPITAL & PHARMACY DASHBOARD
  // ----------------------------------------------------------------------
  return (
    <div style={{ maxWidth: '1240px', margin: '0 auto', padding: '24px 16px' }}>
      {/* Facility Header Card */}
      <div style={{
        background: '#ffffff',
        borderRadius: '16px',
        border: '1px solid #e2e8f0',
        padding: '20px 24px',
        marginBottom: '20px',
        boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05)',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '16px'
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <h1 style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a' }}>
              {activeFacility?.name || 'Healthcare Facility'}
            </h1>
            <span className={activeFacility?.type === 'govt_hospital' || activeFacility?.type === 'phc' ? 'badge-phc' : activeFacility?.type === 'jan_aushadhi' ? 'badge-janaushadhi' : 'badge-retail'}>
              {getFacilityTypeLabel(activeFacility?.type)}
            </span>
            <span style={{ fontSize: '11px', background: '#ecfdf5', color: '#065f46', border: '1px solid #a7f3d0', padding: '2px 8px', borderRadius: '6px', fontWeight: 600 }}>
              ✓ Verified Facility
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '14px', fontSize: '13px', color: '#64748b', marginTop: '6px' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <MapPin size={14} color="#0f766e" />
              <span>{activeFacility?.address || 'Bengaluru'}</span>
            </span>
            {activeFacility?.phone && (
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Phone size={14} color="#0f766e" />
                <span>{activeFacility.phone}</span>
              </span>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            onClick={handleConfirmAllFresh}
            className="btn-secondary"
            title={t?.fac_btn_confirm_fresh || 'Update all stock timestamps to verified fresh'}
            style={{ fontSize: '13px' }}
          >
            <RefreshCw size={14} />
            <span>{t?.fac_btn_confirm_fresh || 'Confirm All Fresh'}</span>
          </button>

          <button
            onClick={handleOpenAddModal}
            className="btn-primary"
            style={{ fontSize: '13px' }}
          >
            <Plus size={16} />
            <span>{t?.fac_btn_add_med || 'Add Medicine'}</span>
          </button>
        </div>
      </div>

      {/* QUICK DISPENSE & TOKEN DESK */}
      <div style={{
        background: '#f8fafc',
        border: '1.5px solid #0f766e',
        borderRadius: '14px',
        padding: '16px 20px',
        marginBottom: '24px',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            background: '#0f766e',
            color: '#ffffff',
            width: '36px',
            height: '36px',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <Ticket size={20} />
          </div>
          <div>
            <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
              {t?.fac_dispense_title || 'Quick Dispense & Token Verification Desk'}
            </div>
            <div style={{ fontSize: '12px', color: '#64748b' }}>
              {t?.fac_dispense_sub || 'Enter patient 6-digit hold code to verify medicine release or diagnostic booking'}
            </div>
          </div>
        </div>

        <form onSubmit={handleDispenseCode} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <input
            type="text"
            maxLength={6}
            placeholder={t?.fac_code_placeholder || '6-Digit Code'}
            value={pickupCodeInput}
            onChange={(e) => setPickupCodeInput(e.target.value.toUpperCase())}
            style={{
              padding: '8px 12px',
              border: '1.5px solid #cbd5e1',
              borderRadius: '8px',
              fontSize: '15px',
              fontWeight: 800,
              letterSpacing: '2px',
              fontFamily: 'monospace',
              width: '150px',
              textAlign: 'center'
            }}
          />
          <button
            type="submit"
            className="btn-primary"
            style={{ padding: '8px 16px', fontSize: '13px' }}
          >
            {t?.fac_btn_verify || 'Verify & Process'}
          </button>
        </form>
      </div>

      {dispenseStatus && (
        <div style={{
          padding: '10px 16px',
          borderRadius: '8px',
          marginBottom: '16px',
          fontSize: '13px',
          fontWeight: 600,
          background: dispenseStatus.success ? '#ecfdf5' : '#fef2f2',
          color: dispenseStatus.success ? '#065f46' : '#991b1b',
          border: `1px solid ${dispenseStatus.success ? '#a7f3d0' : '#fecaca'}`
        }}>
          {dispenseStatus.message}
        </div>
      )}

      {/* DASHBOARD TABS */}
      <div style={{
        display: 'flex',
        borderBottom: '1px solid #e2e8f0',
        marginBottom: '20px',
        gap: '24px'
      }}>
        {/* Tab 1: Medicines */}
        <button
          onClick={() => setActiveTab('inventory')}
          style={{
            background: 'none',
            border: 'none',
            padding: '10px 0',
            fontSize: '14px',
            fontWeight: 700,
            color: activeTab === 'inventory' ? '#0f766e' : '#64748b',
            borderBottom: activeTab === 'inventory' ? '2px solid #0f766e' : '2px solid transparent',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <span>💊 {t?.tab_medicines_stock || 'Medicines Stock'}</span>
          <span style={{ fontSize: '11px', background: '#f1f5f9', color: '#475569', padding: '1px 6px', borderRadius: '10px' }}>
            {inventory.length}
          </span>
        </button>

        {/* Tab 2: Diagnostic Services */}
        <button
          onClick={() => setActiveTab('diagnostics')}
          style={{
            background: 'none',
            border: 'none',
            padding: '10px 0',
            fontSize: '14px',
            fontWeight: 700,
            color: activeTab === 'diagnostics' ? '#0f766e' : '#64748b',
            borderBottom: activeTab === 'diagnostics' ? '2px solid #0f766e' : '2px solid transparent',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <span>🔬 {t?.fac_tab_diag || 'Diagnostic Tests & Lab'}</span>
          <span style={{ fontSize: '11px', background: '#f1f5f9', color: '#475569', padding: '1px 6px', borderRadius: '10px' }}>
            {diagnosticServices.filter(s => s.available).length} {t?.fac_active_count || 'Active'}
          </span>
        </button>

        {/* Tab 3: Customer Holds */}
        <button
          onClick={() => setActiveTab('holds')}
          style={{
            background: 'none',
            border: 'none',
            padding: '10px 0',
            fontSize: '14px',
            fontWeight: 700,
            color: activeTab === 'holds' ? '#0f766e' : '#64748b',
            borderBottom: activeTab === 'holds' ? '2px solid #0f766e' : '2px solid transparent',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <span>🎟️ {t?.fac_tab_holds || 'Active Patient Holds'}</span>
          <span style={{ fontSize: '11px', background: reservations.length > 0 ? '#ecfdf5' : '#f1f5f9', color: reservations.length > 0 ? '#065f46' : '#475569', padding: '1px 6px', borderRadius: '10px' }}>
            {reservations.length}
          </span>
        </button>
      </div>

      {/* TAB 1: MEDICINES INVENTORY */}
      {activeTab === 'inventory' && (
        <div>
          {/* Controls Bar */}
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            marginBottom: '16px'
          }}>
            <div style={{ position: 'relative', width: '300px' }}>
              <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: '12px', top: '11px' }} />
              <input
                type="text"
                placeholder={t?.fac_filter_placeholder || 'Filter medicines by brand or salt...'}
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="input-field"
                style={{ paddingLeft: '36px', height: '38px' }}
              />
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <label
                className="btn-secondary"
                style={{ fontSize: '13px', cursor: 'pointer' }}
              >
                <FileSpreadsheet size={14} color="#0f766e" />
                <span>{excelUploading ? (t?.fac_uploading || 'Uploading...') : (t?.fac_excel_import || 'Excel / CSV Import')}</span>
                <input
                  type="file"
                  accept=".csv, .xlsx, .xls"
                  onChange={handleExcelUpload}
                  style={{ display: 'none' }}
                />
              </label>
            </div>
          </div>

          {excelMessage && (
            <div style={{ padding: '8px 12px', borderRadius: '6px', background: '#f0fdfa', color: '#0f766e', fontSize: '13px', marginBottom: '14px', border: '1px solid #ccfbf1' }}>
              {excelMessage}
            </div>
          )}

          {/* Inventory Table */}
          {inventory.length === 0 ? (
            <div style={{
              background: '#ffffff',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              padding: '48px 24px',
              textAlign: 'center'
            }}>
              <div style={{ width: '48px', height: '48px', background: '#f0fdfa', color: '#0f766e', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
                <Plus size={24} />
              </div>
              <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                {t?.fac_empty_stock_title || 'Facility Medicine Stock is Empty'}
              </h3>
              <p style={{ fontSize: '13px', color: '#64748b', margin: '6px auto 16px', maxWidth: '380px' }}>
                {t?.fac_empty_stock_sub || 'Add your essential drugs manually or import an Excel sheet so patients can verify live availability before travelling.'}
              </p>
              <button
                onClick={handleOpenAddModal}
                className="btn-primary"
                style={{ padding: '8px 18px', fontSize: '13px' }}
              >
                <Plus size={15} />
                <span>{t?.fac_add_first_med || 'Add First Medicine'}</span>
              </button>
            </div>
          ) : (
            <div style={{
              background: '#ffffff',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              overflow: 'hidden',
              boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)'
            }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569', fontSize: '12px', textTransform: 'uppercase' }}>
                    <th style={{ padding: '12px 16px', fontWeight: 600 }}>{t?.col_med_salt || 'Medicine & Generic Salt'}</th>
                    <th style={{ padding: '12px 16px', fontWeight: 600 }}>{t?.col_stock_status || 'Stock Status'}</th>
                    <th style={{ padding: '12px 16px', fontWeight: 600 }}>{t?.col_quantity || 'Quantity'}</th>
                    <th style={{ padding: '12px 16px', fontWeight: 600 }}>{t?.col_unit_price || 'Unit Price'}</th>
                    <th style={{ padding: '12px 16px', fontWeight: 600 }}>{t?.col_last_verified || 'Last Verified'}</th>
                    <th style={{ padding: '12px 16px', fontWeight: 600, textAlign: 'right' }}>{t?.col_actions || 'Actions'}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInventory.map((item) => (
                    <tr key={item.inventory_id || item.medicine_id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>
                          {item.brand_name}
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                          {item.composition || item.generic_name} • <span style={{ textTransform: 'capitalize' }}>{item.form}</span>
                        </div>
                      </td>

                      {/* 1-Click Status Switcher */}
                      <td style={{ padding: '12px 16px' }}>
                        <button
                          type="button"
                          onClick={() => handleToggleStockStatus(item.medicine_id, item.status, item.quantity)}
                          title="Click to toggle status"
                          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                        >
                          <span className={item.status === 'in_stock' ? 'badge-instock' : item.status === 'low' ? 'badge-low' : 'badge-outofstock'}>
                            {item.status === 'in_stock' ? `● ${t?.status_in_stock || 'In Stock'}` : item.status === 'low' ? `▲ ${t?.status_low || 'Low Stock'}` : `✕ ${t?.status_out || 'Out of Stock'}`}
                          </span>
                        </button>
                      </td>

                      <td style={{ padding: '12px 16px', fontWeight: 600, color: '#334155' }}>
                        {item.quantity !== null && item.quantity !== undefined ? item.quantity : '—'} {t?.units_word || 'units'}
                      </td>

                      <td style={{ padding: '12px 16px', fontWeight: 600, color: '#334155' }}>
                        ₹{item.unit_price || 0}
                      </td>

                      <td style={{ padding: '12px 16px', fontSize: '12px', color: '#64748b' }}>
                        {item.freshness === 'fresh' ? `🟢 ${t?.fresh_today || 'Today'}` : item.freshness === 'aging' ? `🟡 ${t?.fresh_2d || '2d ago'}` : `⚪ ${t?.fresh_weekly || 'Weekly'}`}
                      </td>

                      <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                        <button
                          onClick={() => handleDeleteMedicine(item.medicine_id, item.brand_name)}
                          title="Remove from store"
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: '#94a3b8',
                            cursor: 'pointer',
                            padding: '4px'
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: DIAGNOSTIC SERVICES & LABS */}
      {activeTab === 'diagnostics' && (
        <div>
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            marginBottom: '16px'
          }}>
            <div>
              <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                {t?.fac_diag_title || 'Hospital Diagnostic Services & Equipment Status'}
              </h3>
              <p style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                {t?.fac_diag_sub || 'Keep laboratory test availability and machine status updated so patients avoid wasted travel.'}
              </p>
            </div>

            <button
              onClick={() => setShowAddServiceModal(true)}
              className="btn-primary"
              style={{ fontSize: '13px' }}
            >
              <Plus size={15} />
              <span>{t?.fac_add_diag_btn || 'Add Diagnostic Service'}</span>
            </button>
          </div>

          <div style={{
            background: '#ffffff',
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            overflow: 'hidden',
            boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)'
          }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569', fontSize: '12px', textTransform: 'uppercase' }}>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>{t?.col_diag_test || 'Diagnostic Test / Service'}</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>{t?.col_category || 'Category'}</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>{t?.col_op_status || 'Operational Status'}</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>{t?.col_fee || 'Fee / Tariff'}</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600, textAlign: 'right' }}>{t?.col_quick_toggle || 'Quick Toggle'}</th>
                </tr>
              </thead>
              <tbody>
                {diagnosticServices.map((srv) => (
                  <tr key={srv.service_id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '12px 16px', fontWeight: 700, color: '#0f172a' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Microscope size={16} color="#0f766e" />
                        <span>{srv.name}</span>
                      </div>
                    </td>

                    <td style={{ padding: '12px 16px', color: '#64748b' }}>
                      {srv.category || 'Pathology'}
                    </td>

                    <td style={{ padding: '12px 16px' }}>
                      <span className={srv.available ? 'badge-instock' : 'badge-outofstock'}>
                        {srv.available ? `● ${t?.status_operational || 'Operational / Available'}` : `✕ ${t?.status_machine_down || 'Machine Down / Closed'}`}
                      </span>
                    </td>

                    <td style={{ padding: '12px 16px', fontWeight: 600, color: '#334155' }}>
                      {srv.price === 0 ? (t?.free_price || '₹0 (Free / Govt)') : `₹${srv.price}`}
                    </td>

                    <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                      <button
                        onClick={() => handleToggleService(srv.service_id, srv.available, srv.price)}
                        className="btn-secondary"
                        style={{ padding: '4px 10px', fontSize: '11px', borderRadius: '6px' }}
                      >
                        {srv.available ? (t?.btn_mark_down || 'Mark Down') : (t?.btn_mark_available || 'Mark Available')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: ACTIVE HOLDS & RESERVATIONS */}
      {activeTab === 'holds' && (
        <div>
          {reservations.length === 0 ? (
            <div style={{
              background: '#ffffff',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              padding: '48px 24px',
              textAlign: 'center'
            }}>
              <Ticket size={32} color="#94a3b8" style={{ margin: '0 auto 12px' }} />
              <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                {t?.fac_holds_empty_title || 'No Active Patient Holds or Diagnostic Tokens'}
              </h3>
              <p style={{ fontSize: '13px', color: '#64748b', marginTop: '4px' }}>
                {t?.fac_holds_empty_sub || 'When patients reserve medicines or diagnostic slots online, their 6-digit verification codes show here.'}
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {reservations.map((res) => {
                const code = res.pickup_code || res.code || '------';
                const isCollected = res.status === 'collected' || res.status === 'completed';
                return (
                  <div
                    key={res.id || code}
                    style={{
                      background: '#ffffff',
                      border: isCollected ? '1px solid #bbf7d0' : '1.5px solid #0f766e',
                      borderRadius: '12px',
                      padding: '16px 20px',
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '14px'
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                          {res.medicine_name || res.service_name || 'Prescription Medicine / Test'}
                        </span>
                        <span style={{ fontSize: '12px', background: '#f1f5f9', padding: '2px 8px', borderRadius: '6px', fontWeight: 600 }}>
                          Qty: {res.quantity || 1}
                        </span>
                      </div>
                      <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                        Patient: {res.patient_name || res.user_name || 'Walk-in Patient'} • Phone: {res.patient_phone || res.phone || 'On file'}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                      <div style={{
                        background: '#0f766e',
                        color: '#ffffff',
                        padding: '6px 14px',
                        borderRadius: '8px',
                        fontFamily: 'monospace',
                        fontWeight: 900,
                        fontSize: '18px',
                        letterSpacing: '2px'
                      }}>
                        {code}
                      </div>

                      {!isCollected && (
                        <button
                          onClick={() => handleDispenseCode(null, code)}
                          className="btn-primary"
                          style={{ padding: '7px 14px', fontSize: '13px' }}
                        >
                          {t?.btn_dispense_process || '✓ Dispense / Process'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ADD MEDICINE MODAL */}
      {showAddModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(15, 23, 42, 0.6)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '16px'
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            width: '100%',
            maxWidth: '480px',
            boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)',
            overflow: 'hidden'
          }}>
            <div style={{
              padding: '16px 20px',
              borderBottom: '1px solid #f1f5f9',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                Add Medicine to Facility Stock
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveMedicine} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', background: '#f1f5f9', borderRadius: '8px', padding: '3px', border: '1px solid #e2e8f0' }}>
                <button
                  type="button"
                  onClick={() => setIsCustomMed(false)}
                  style={{
                    flex: 1,
                    padding: '6px',
                    borderRadius: '6px',
                    border: 'none',
                    background: !isCustomMed ? '#ffffff' : 'transparent',
                    color: !isCustomMed ? '#0f766e' : '#64748b',
                    fontWeight: !isCustomMed ? 700 : 500,
                    fontSize: '12px',
                    cursor: 'pointer'
                  }}
                >
                  Pick from Catalog
                </button>
                <button
                  type="button"
                  onClick={() => setIsCustomMed(true)}
                  style={{
                    flex: 1,
                    padding: '6px',
                    borderRadius: '6px',
                    border: 'none',
                    background: isCustomMed ? '#ffffff' : 'transparent',
                    color: isCustomMed ? '#0f766e' : '#64748b',
                    fontWeight: isCustomMed ? 700 : 500,
                    fontSize: '12px',
                    cursor: 'pointer'
                  }}
                >
                  Create Custom Drug
                </button>
              </div>

              {!isCustomMed ? (
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                    Select Medicine
                  </label>
                  <select
                    className="input-field"
                    onChange={(e) => {
                      const med = catalogMedicines.find(m => m.id === e.target.value);
                      setSelectedCatalogMed(med);
                    }}
                    defaultValue=""
                    required
                  >
                    <option value="" disabled>Choose a medicine from catalog...</option>
                    {catalogMedicines.map(m => (
                      <option key={m.id} value={m.id}>
                        {m.brand_name} ({m.generic_name}) - {m.strength || 'Standard'}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                      Brand / Drug Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Crocin Advance / Augmentin 625"
                      value={customBrand}
                      onChange={(e) => setCustomBrand(e.target.value)}
                      className="input-field"
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                      Generic Salt / Composition
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Paracetamol 650mg / Amoxicillin"
                      value={customGeneric}
                      onChange={(e) => setCustomGeneric(e.target.value)}
                      className="input-field"
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                      Dosage Form
                    </label>
                    <select
                      value={customForm}
                      onChange={(e) => setCustomForm(e.target.value)}
                      className="input-field"
                    >
                      <option value="tablet">Tablet</option>
                      <option value="capsule">Capsule</option>
                      <option value="syrup">Syrup</option>
                      <option value="injection">Injection</option>
                      <option value="inhaler">Inhaler</option>
                      <option value="ointment">Ointment</option>
                    </select>
                  </div>
                </div>
              )}

              {/* Stock Details */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                    Stock Status
                  </label>
                  <select
                    value={newMedStatus}
                    onChange={(e) => setNewMedStatus(e.target.value)}
                    className="input-field"
                  >
                    <option value="in_stock">In Stock</option>
                    <option value="low">Low Stock</option>
                    <option value="out_of_stock">Out of Stock</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                    Quantity (Units)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newMedQty}
                    onChange={(e) => setNewMedQty(e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                    Price (₹ Tariff / Free)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={newMedPrice}
                    onChange={(e) => setNewMedPrice(e.target.value)}
                    className="input-field"
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                    Batch No. (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. B-2026-X"
                    value={newMedBatch}
                    onChange={(e) => setNewMedBatch(e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingMed}
                className="btn-primary"
                style={{ padding: '10px', marginTop: '6px' }}
              >
                {savingMed ? 'Saving to Stock...' : 'Save to Inventory'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ADD DIAGNOSTIC SERVICE MODAL */}
      {showAddServiceModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(15, 23, 42, 0.6)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '16px'
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            width: '100%',
            maxWidth: '440px',
            boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)',
            overflow: 'hidden'
          }}>
            <div style={{
              padding: '16px 20px',
              borderBottom: '1px solid #f1f5f9',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                Add Hospital Diagnostic Service
              </h3>
              <button
                onClick={() => setShowAddServiceModal(false)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveService} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                  Test / Service Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ultrasound Abdomen / Thyroid Profile (T3, T4, TSH)"
                  value={newServiceName}
                  onChange={(e) => setNewServiceName(e.target.value)}
                  className="input-field"
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                  Department / Category
                </label>
                <select
                  value={newServiceCategory}
                  onChange={(e) => setNewServiceCategory(e.target.value)}
                  className="input-field"
                >
                  <option value="Pathology">Pathology / Blood Test</option>
                  <option value="Radiology">Radiology / X-Ray / CT</option>
                  <option value="Cardiology">Cardiology / ECG</option>
                  <option value="Biochemistry">Biochemistry</option>
                  <option value="Microbiology">Microbiology</option>
                  <option value="General">General Screening</option>
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                    Fee / Tariff (₹0 = Free)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newServicePrice}
                    onChange={(e) => setNewServicePrice(e.target.value)}
                    className="input-field"
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                    Machine Status
                  </label>
                  <select
                    value={newServiceAvailable ? 'true' : 'false'}
                    onChange={(e) => setNewServiceAvailable(e.target.value === 'true')}
                    className="input-field"
                  >
                    <option value="true">● Operational / Available</option>
                    <option value="false">✕ Down / Unavailable</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={savingService}
                className="btn-primary"
                style={{ padding: '10px', marginTop: '6px' }}
              >
                {savingService ? 'Saving...' : 'Add Diagnostic Service'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
