import React, { useState, useEffect } from 'react';
import { apiClient } from '../services/api';
import ExcelUploadModal from '../components/ExcelUploadModal';
import {
  Building2, Search, Plus, Trash2, AlertTriangle, RefreshCw, MapPin, Phone,
  Ticket, X, FileSpreadsheet, Microscope, Edit3, Save, Eye
} from 'lucide-react';

export default function FacilityView({ t = {}, user, onUserLogin, onLogout, onNavigatePublic }) {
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
  const [activeTab, setActiveTab] = useState('inventory'); // 'inventory' | 'diagnostics' | 'holds'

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
  const [newMedPrice, setNewMedPrice] = useState('0');
  const [newMedBatch, setNewMedBatch] = useState('');
  const [savingMed, setSavingMed] = useState(false);

  // Edit Existing Medicine Modal (Quantity + Amount ₹ + Status)
  const [editingItem, setEditingItem] = useState(null);
  const [editQty, setEditQty] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editStatus, setEditStatus] = useState('in_stock');
  const [editBatch, setEditBatch] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Add Diagnostic Service Modal State
  const [showAddServiceModal, setShowAddServiceModal] = useState(false);
  const [newServiceName, setNewServiceName] = useState('');
  const [newServiceCategory, setNewServiceCategory] = useState('Pathology');
  const [newServicePrice, setNewServicePrice] = useState('0');
  const [newServiceAvailable, setNewServiceAvailable] = useState(true);
  const [savingService, setSavingService] = useState(false);

  // Diagnostic inline price editing
  const [servicePriceEdits, setServicePriceEdits] = useState({});

  // Excel Upload Modal
  const [showExcelModal, setShowExcelModal] = useState(false);

  useEffect(() => {
    if (user && (user.role === 'staff' || user.role === 'admin')) {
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
      const servicesList = srvData.services || [];
      setDiagnosticServices(servicesList);
      const priceMap = {};
      servicesList.forEach(s => { priceMap[s.service_id] = String(s.price ?? 0); });
      setServicePriceEdits(priceMap);

      const resData = await apiClient.getFacilityReservations(facilityId);
      setReservations(resData.reservations || []);
    } catch (err) {
      console.error('Error refreshing facility data:', err);
    }
  };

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
      onUserLogin?.(res.user);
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

  const handleDetectGPS = () => {
    setGeoDetecting(true);
    setGeoMessage('Detecting facility location...');
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setFacilityLat(pos.coords.latitude.toFixed(6));
          setFacilityLng(pos.coords.longitude.toFixed(6));
          setGeoMessage(`✓ GPS captured (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`);
          setGeoDetecting(false);
        },
        async () => {
          if (facilityAddress.trim()) {
            try {
              const geo = await apiClient.geocode(facilityAddress.trim());
              if (geo?.latitude && geo?.longitude) {
                setFacilityLat(geo.latitude.toFixed(6));
                setFacilityLng(geo.longitude.toFixed(6));
                setGeoMessage(`✓ Geocoded from address (${geo.latitude.toFixed(4)}, ${geo.longitude.toFixed(4)})`);
                setGeoDetecting(false);
                return;
              }
            } catch {}
          }
          setGeoMessage('Could not auto-detect GPS. Please enter latitude/longitude or address.');
          setGeoDetecting(false);
        },
        { timeout: 5000, enableHighAccuracy: false }
      );
    } else {
      setGeoMessage('Geolocation unavailable in browser.');
      setGeoDetecting(false);
    }
  };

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
        facilityLat: facilityLat ? parseFloat(facilityLat) : undefined,
        facilityLng: facilityLng ? parseFloat(facilityLng) : undefined
      });

      onUserLogin?.(res.user);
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

  const handleDispenseCode = async (e, directCode = null) => {
    if (e && e.preventDefault) e.preventDefault();
    const code = (directCode || pickupCodeInput || '').trim().toUpperCase();
    if (!code) return;
    setDispenseStatus(null);
    try {
      const res = await apiClient.collectReservation('code', code);
      setDispenseStatus({ success: true, message: res.message || `Code [ ${code} ] verified & dispensed!` });
      setPickupCodeInput('');
      if (activeFacility) refreshAllData(activeFacility.id);
    } catch (err) {
      setDispenseStatus({ success: false, message: err.message || 'Invalid or expired pickup code' });
    }
  };

  const handleToggleStockStatus = async (item) => {
    if (!activeFacility) return;
    const nextStatus = item.status === 'in_stock' ? 'low' : item.status === 'low' ? 'out_of_stock' : 'in_stock';
    try {
      await apiClient.updateStock(activeFacility.id, item.medicine_id, nextStatus, item.quantity, item.unit_price, item.batch_number);
      setInventory(prev => prev.map(i => i.medicine_id === item.medicine_id ? { ...i, status: nextStatus, freshness: 'fresh' } : i));
    } catch (err) {
      alert('Failed to update status: ' + err.message);
    }
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setEditStatus(item.status || 'in_stock');
    setEditQty(item.quantity !== null && item.quantity !== undefined ? String(item.quantity) : '');
    setEditPrice(item.unit_price !== null && item.unit_price !== undefined ? String(item.unit_price) : '0');
    setEditBatch(item.batch_number || '');
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!activeFacility || !editingItem) return;
    setSavingEdit(true);
    try {
      const qtyVal = editQty !== '' ? parseInt(editQty, 10) : null;
      const priceVal = editPrice !== '' ? parseFloat(editPrice) : null;
      await apiClient.updateStock(activeFacility.id, editingItem.medicine_id, editStatus, qtyVal, priceVal, editBatch.trim() || null);
      setEditingItem(null);
      await refreshAllData(activeFacility.id);
    } catch (err) {
      alert('Failed to save changes: ' + err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleService = async (serviceId, currentAvailable, isConfigured) => {
    if (!activeFacility) return;
    const nextAvailable = isConfigured ? !currentAvailable : true;
    const currentPrice = parseFloat(servicePriceEdits[serviceId] ?? 0) || 0;
    try {
      await apiClient.updateFacilityService(activeFacility.id, serviceId, nextAvailable, currentPrice);
      setDiagnosticServices(prev => prev.map(s => s.service_id === serviceId ? { ...s, configured: true, available: nextAvailable, price: currentPrice } : s));
    } catch (err) {
      alert('Failed to update service: ' + err.message);
    }
  };

  const handleSaveServicePrice = async (srv) => {
    if (!activeFacility) return;
    const newPrice = Math.max(0, parseFloat(servicePriceEdits[srv.service_id] ?? srv.price ?? 0) || 0);
    const nextAvailable = srv.configured ? srv.available : true;
    try {
      await apiClient.updateFacilityService(activeFacility.id, srv.service_id, nextAvailable, newPrice);
      setDiagnosticServices(prev => prev.map(s => s.service_id === srv.service_id ? { ...s, configured: true, available: nextAvailable, price: newPrice } : s));
    } catch (err) {
      alert('Failed to update service fee: ' + err.message);
    }
  };

  const handleUnlistService = async (serviceId, serviceName) => {
    if (!activeFacility) return;
    if (!window.confirm(`Unlist "${serviceName}" from public search?`)) return;
    try {
      await apiClient.deleteFacilityService(activeFacility.id, serviceId);
      setDiagnosticServices(prev => prev.map(s => s.service_id === serviceId ? { ...s, configured: false, available: false } : s));
    } catch (err) {
      alert('Failed to unlist service: ' + err.message);
    }
  };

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

  const handleSaveMedicine = async (e) => {
    e.preventDefault();
    if (!activeFacility) return;
    setSavingMed(true);
    try {
      const payload = {
        status: newMedStatus,
        quantity: newMedQty !== '' ? parseInt(newMedQty, 10) : 0,
        unit_price: newMedPrice !== '' ? parseFloat(newMedPrice) : 0,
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

  const handleConfirmAllFresh = async () => {
    if (!activeFacility) return;
    try {
      const res = await apiClient.bulkUpdate(activeFacility.id, { confirmAllUnchanged: true });
      alert(res.message || 'All stock timestamps verified fresh!');
      refreshAllData(activeFacility.id);
    } catch (err) {
      alert(err.message || 'Confirmation failed');
    }
  };

  const filteredInventory = inventory.filter(item => {
    if (!searchFilter.trim()) return true;
    const q = searchFilter.toLowerCase();
    return (
      item.brand_name?.toLowerCase().includes(q) ||
      item.generic_name?.toLowerCase().includes(q) ||
      item.composition?.toLowerCase().includes(q)
    );
  });

  const getFacilityTypeLabel = (type) => {
    switch (type) {
      case 'govt_hospital': return 'Government Hospital';
      case 'phc': return 'Primary Health Centre (PHC)';
      case 'jan_aushadhi': return 'Jan Aushadhi Kendra';
      case 'private_pharmacy': return 'Retail Chemist';
      case 'diagnostic_center': return 'Diagnostic & Lab Center';
      default: return 'Healthcare Facility';
    }
  };

  // STRICT ROLE GUARD: If logged in as a Public Citizen, clearly separate from Facility Staff Portal
  if (user && user.role === 'patient') {
    return (
      <div style={{ maxWidth: '540px', margin: '48px auto', padding: '0 16px' }}>
        <div style={{
          background: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          padding: '32px 24px',
          textAlign: 'center',
          boxShadow: '0 4px 12px rgba(15, 23, 42, 0.05)'
        }}>
          <div style={{
            width: '52px', height: '52px',
            background: '#fef2f2', color: '#dc2626',
            borderRadius: '12px',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 14px'
          }}>
            <AlertTriangle size={26} />
          </div>
          <div style={{ fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', color: '#1e40af', letterSpacing: '0.5px', marginBottom: '4px' }}>
            Facility Staff Only
          </div>
          <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>
            Pharmacy &amp; Hospital Portal Access Restricted
          </h2>
          <p style={{ fontSize: '14px', color: '#475569', marginTop: '8px', lineHeight: 1.5 }}>
            You are currently signed in as a <strong>Public Citizen</strong> ({user.name || user.username}). Citizen accounts cannot access facility inventory management or dispense controls.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'center', marginTop: '22px' }}>
            <button
              type="button"
              onClick={() => onLogout?.()}
              className="btn-primary"
              style={{ padding: '10px 18px', fontSize: '13px', background: '#1e40af', borderColor: '#1e40af' }}
            >
              Sign Out &amp; Open Facility Login
            </button>
            <button
              type="button"
              onClick={() => onNavigatePublic?.()}
              className="btn-secondary"
              style={{ padding: '10px 18px', fontSize: '13px' }}
            >
              Back to Public Search
            </button>
          </div>
        </div>
      </div>
    );
  }

  // NOT LOGGED IN AS STAFF/ADMIN
  if (!user || (user.role !== 'staff' && user.role !== 'admin')) {
    return (
      <div style={{ maxWidth: '540px', margin: '40px auto', padding: '0 16px' }}>
        <div style={{
          background: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 4px 12px rgba(15, 23, 42, 0.05)',
          overflow: 'hidden'
        }}>
          <div style={{ padding: '24px 24px 16px', borderBottom: '1px solid #f1f5f9', textAlign: 'center' }}>
            <div style={{
              width: '48px', height: '48px',
              background: '#f0fdfa', color: '#0f766e',
              borderRadius: '12px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 12px'
            }}>
              <Building2 size={24} />
            </div>
            <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>
              {t.pharmacy_portal_title || 'Pharmacy & Hospital Portal'}
            </h2>
            <p style={{ fontSize: '13px', color: '#64748b', marginTop: '4px' }}>
              {t.pharmacy_portal_sub || 'Create an account or sign in to manage real medicine inventory, unit prices/amounts, diagnostic labs, and patient pickup codes.'}
            </p>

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
                {t.tab_signin || 'Sign In'}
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
                {t.tab_create_facility || 'Create Facility Account'}
              </button>
            </div>
          </div>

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
              <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                    Username or Email
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Enter facility staff username or email"
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    className="input-field"
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="Enter your password"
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
                  {authLoading ? 'Signing In...' : 'Sign In to Facility Portal'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', textTransform: 'uppercase', marginBottom: '4px' }}>
                    1. Staff Account Credentials
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <input
                      type="text"
                      required
                      placeholder="Doctor / Staff Name *"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      className="input-field"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Username (min 3 chars) *"
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      className="input-field"
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <input
                    type="email"
                    placeholder="Email Address (Optional)"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    className="input-field"
                  />
                  <input
                    type="tel"
                    required
                    placeholder="Mobile Phone *"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    className="input-field"
                  />
                </div>

                <input
                  type="password"
                  required
                  placeholder="Password (min 6 characters) *"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  className="input-field"
                />

                <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '10px' }}>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', textTransform: 'uppercase', marginBottom: '4px' }}>
                    2. Hospital / Pharmacy Details
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Facility Name (e.g. City General Hospital / MedCare Pharmacy) *"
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
                    <option value="private_pharmacy">🏪 Retail Pharmacy &amp; Chemist</option>
                    <option value="diagnostic_center">🔬 Public Diagnostic &amp; Pathology Lab</option>
                  </select>

                  <input
                    type="text"
                    required
                    placeholder="Complete Address, Area, City *"
                    value={facilityAddress}
                    onChange={(e) => setFacilityAddress(e.target.value)}
                    className="input-field"
                    style={{ marginBottom: '8px' }}
                  />
                </div>

                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <span style={{ fontSize: '12px', fontWeight: 600, color: '#475569' }}>
                      GPS Coordinates (for Distance &amp; Map Pin)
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
                      placeholder="Latitude"
                      value={facilityLat}
                      onChange={(e) => setFacilityLat(e.target.value)}
                      className="input-field"
                    />
                    <input
                      type="text"
                      placeholder="Longitude"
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
                  {authLoading ? 'Creating Account...' : 'Create Account & Open Dashboard'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (inventoryLoading && !activeFacility) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 16px', color: '#64748b' }}>
        <RefreshCw size={26} className="animate-spin" style={{ margin: '0 auto 10px', color: '#0f766e' }} />
        <div>Loading your facility portal...</div>
      </div>
    );
  }

  if (!activeFacility) {
    return (
      <div style={{ maxWidth: '520px', margin: '48px auto', padding: '24px', background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
        <Building2 size={36} color="#0f766e" style={{ margin: '0 auto 12px' }} />
        <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>No Facility Linked to This Account</h3>
        <p style={{ fontSize: '13px', color: '#64748b', marginTop: '6px' }}>
          Please log out and register a new Pharmacy / Hospital account to manage inventory and diagnostic tests.
        </p>
      </div>
    );
  }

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
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a' }}>
              {activeFacility.name}
            </h1>
            <span className={activeFacility.type === 'govt_hospital' || activeFacility.type === 'phc' ? 'badge-phc' : activeFacility.type === 'jan_aushadhi' ? 'badge-janaushadhi' : 'badge-retail'}>
              {getFacilityTypeLabel(activeFacility.type)}
            </span>
            <span style={{ fontSize: '11px', background: '#ecfdf5', color: '#065f46', border: '1px solid #a7f3d0', padding: '2px 8px', borderRadius: '6px', fontWeight: 600 }}>
              ✓ Verified Facility
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '14px', fontSize: '13px', color: '#64748b', marginTop: '6px' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <MapPin size={14} color="#0f766e" />
              <span>{activeFacility.address}</span>
            </span>
            {activeFacility.phone && (
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Phone size={14} color="#0f766e" />
                <span>{activeFacility.phone}</span>
              </span>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => onNavigatePublic?.()}
            className="btn-secondary"
            title="Preview how citizens see your facility on Public Search"
            style={{ fontSize: '13px', borderColor: '#99f6e4', color: '#0f766e', background: '#f0fdfa' }}
          >
            <Eye size={14} />
            <span>View Live Public Listing</span>
          </button>

          <button
            onClick={handleConfirmAllFresh}
            className="btn-secondary"
            title="Update all stock timestamps to verified fresh"
            style={{ fontSize: '13px' }}
          >
            <RefreshCw size={14} />
            <span>Confirm All Fresh</span>
          </button>

          <button
            onClick={handleOpenAddModal}
            className="btn-primary"
            style={{ fontSize: '13px' }}
          >
            <Plus size={16} />
            <span>Add Medicine</span>
          </button>
        </div>
      </div>

      {/* QUICK DISPENSE DESK */}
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
              {t.dispense_title || 'Quick Dispense & Token Verification Desk'}
            </div>
            <div style={{ fontSize: '12px', color: '#64748b' }}>
              {t.dispense_sub || "Enter patient's 6-digit hold code to verify medicine release and decrement stock"}
            </div>
          </div>
        </div>

        <form onSubmit={handleDispenseCode} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <input
            type="text"
            maxLength={6}
            placeholder={t.enter_code || '6-Digit Code'}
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
          <button type="submit" className="btn-primary" style={{ padding: '8px 16px', fontSize: '13px' }}>
            {t.btn_dispense || 'Verify & Process'}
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
      <div style={{ display: 'flex', borderBottom: '1px solid #e2e8f0', marginBottom: '20px', gap: '24px', flexWrap: 'wrap' }}>
        <button
          onClick={() => setActiveTab('inventory')}
          style={{
            background: 'none', border: 'none', padding: '10px 0', fontSize: '14px', fontWeight: 700,
            color: activeTab === 'inventory' ? '#0f766e' : '#64748b',
            borderBottom: activeTab === 'inventory' ? '2px solid #0f766e' : '2px solid transparent',
            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px'
          }}
        >
          <span>💊 {t.tab_medicines_stock || 'Medicines Stock'}</span>
          <span style={{ fontSize: '11px', background: '#f1f5f9', color: '#475569', padding: '1px 6px', borderRadius: '10px' }}>
            {inventory.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('diagnostics')}
          style={{
            background: 'none', border: 'none', padding: '10px 0', fontSize: '14px', fontWeight: 700,
            color: activeTab === 'diagnostics' ? '#0f766e' : '#64748b',
            borderBottom: activeTab === 'diagnostics' ? '2px solid #0f766e' : '2px solid transparent',
            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px'
          }}
        >
          <span>🔬 {t.tab_diagnostics_lab || 'Diagnostic Tests & Lab'}</span>
          <span style={{ fontSize: '11px', background: '#f1f5f9', color: '#475569', padding: '1px 6px', borderRadius: '10px' }}>
            {diagnosticServices.filter(s => s.available).length} Active
          </span>
        </button>

        <button
          onClick={() => setActiveTab('holds')}
          style={{
            background: 'none', border: 'none', padding: '10px 0', fontSize: '14px', fontWeight: 700,
            color: activeTab === 'holds' ? '#0f766e' : '#64748b',
            borderBottom: activeTab === 'holds' ? '2px solid #0f766e' : '2px solid transparent',
            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px'
          }}
        >
          <span>🎟️ {t.tab_active_holds || 'Active Patient Holds'}</span>
          <span style={{ fontSize: '11px', background: reservations.length > 0 ? '#ecfdf5' : '#f1f5f9', color: reservations.length > 0 ? '#065f46' : '#475569', padding: '1px 6px', borderRadius: '10px' }}>
            {reservations.length}
          </span>
        </button>
      </div>

      {/* TAB 1: MEDICINES INVENTORY */}
      {activeTab === 'inventory' && (
        <div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '16px' }}>
            <div style={{ position: 'relative', width: '300px' }}>
              <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: '12px', top: '11px' }} />
              <input
                type="text"
                placeholder="Filter medicines by brand or salt..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="input-field"
                style={{ paddingLeft: '36px', height: '38px' }}
              />
            </div>

            <button
              type="button"
              onClick={() => setShowExcelModal(true)}
              className="btn-secondary"
              style={{ fontSize: '13px' }}
            >
              <FileSpreadsheet size={14} color="#0f766e" />
              <span>Excel / CSV Import</span>
            </button>
          </div>

          {inventory.length === 0 ? (
            <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '48px 24px', textAlign: 'center' }}>
              <div style={{ width: '48px', height: '48px', background: '#f0fdfa', color: '#0f766e', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
                <Plus size={24} />
              </div>
              <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                Facility Medicine Stock is Empty
              </h3>
              <p style={{ fontSize: '13px', color: '#64748b', margin: '6px auto 16px', maxWidth: '380px' }}>
                Add medicines manually with exact quantities and prices/amounts, or import an Excel sheet.
              </p>
              <button onClick={handleOpenAddModal} className="btn-primary" style={{ padding: '8px 18px', fontSize: '13px' }}>
                <Plus size={15} />
                <span>Add First Medicine</span>
              </button>
            </div>
          ) : (
            <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', overflowX: 'auto', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569', fontSize: '12px', textTransform: 'uppercase' }}>
                    <th style={{ padding: '12px 16px', fontWeight: 600 }}>Medicine &amp; Salt</th>
                    <th style={{ padding: '12px 16px', fontWeight: 600 }}>Stock Status</th>
                    <th style={{ padding: '12px 16px', fontWeight: 600 }}>Quantity</th>
                    <th style={{ padding: '12px 16px', fontWeight: 600 }}>Amount (₹)</th>
                    <th style={{ padding: '12px 16px', fontWeight: 600 }}>Last Verified</th>
                    <th style={{ padding: '12px 16px', fontWeight: 600, textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInventory.map((item) => (
                    <tr key={item.inventory_id || item.medicine_id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>{item.brand_name}</div>
                        <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                          {item.composition || item.generic_name} • <span style={{ textTransform: 'capitalize' }}>{item.form}</span>
                          {item.batch_number ? ` • Batch: ${item.batch_number}` : ''}
                        </div>
                      </td>

                      <td style={{ padding: '12px 16px' }}>
                        <button
                          type="button"
                          onClick={() => handleToggleStockStatus(item)}
                          title="Click to toggle status"
                          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                        >
                          <span className={item.status === 'in_stock' ? 'badge-instock' : item.status === 'low' ? 'badge-low' : 'badge-outofstock'}>
                            {item.status === 'in_stock' ? '● In Stock' : item.status === 'low' ? '▲ Low Stock' : '✕ Out of Stock'}
                          </span>
                        </button>
                      </td>

                      <td style={{ padding: '12px 16px', fontWeight: 600, color: '#334155' }}>
                        {item.quantity !== null && item.quantity !== undefined ? `${item.quantity} units` : '—'}
                      </td>

                      <td style={{ padding: '12px 16px', fontWeight: 700, color: '#0f766e' }}>
                        {item.unit_price !== null && item.unit_price !== undefined
                          ? (item.unit_price === 0 ? 'Free (₹0)' : `₹${item.unit_price}`)
                          : 'Not set'}
                      </td>

                      <td style={{ padding: '12px 16px', fontSize: '12px', color: '#64748b' }}>
                        {item.freshness === 'fresh' ? '🟢 Today' : item.freshness === 'aging' ? '🟡 2d ago' : '⚪ Weekly'}
                      </td>

                      <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                          <button
                            onClick={() => openEditModal(item)}
                            title="Edit Quantity & Amount"
                            style={{
                              background: '#f0fdfa',
                              border: '1px solid #99f6e4',
                              color: '#0f766e',
                              borderRadius: '6px',
                              padding: '4px 8px',
                              fontSize: '11px',
                              fontWeight: 600,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            <Edit3 size={12} />
                            <span>Edit Qty / ₹</span>
                          </button>

                          <button
                            onClick={() => handleDeleteMedicine(item.medicine_id, item.brand_name)}
                            title="Remove from store"
                            style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '4px' }}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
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
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '16px' }}>
            <div>
              <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                Hospital Diagnostic Services &amp; Fee Amount
              </h3>
              <p style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                Update machine operational status and test fee amount (₹) for patients.
              </p>
            </div>

            <button onClick={() => setShowAddServiceModal(true)} className="btn-primary" style={{ fontSize: '13px' }}>
              <Plus size={15} />
              <span>Add Diagnostic Service</span>
            </button>
          </div>

          <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', overflowX: 'auto', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569', fontSize: '12px', textTransform: 'uppercase' }}>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>Diagnostic Test / Service</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>Category</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>Status</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>Fee / Amount (₹)</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600, textAlign: 'right' }}>Quick Toggle</th>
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
                      {!srv.configured ? (
                        <span style={{ background: '#f1f5f9', color: '#64748b', border: '1px solid #cbd5e1', fontWeight: 600, borderRadius: '9999px', padding: '2px 8px', fontSize: '11px' }}>
                          ○ Not Listed Yet
                        </span>
                      ) : (
                        <span className={srv.available ? 'badge-instock' : 'badge-outofstock'}>
                          {srv.available ? '● Published: Operational' : '✕ Published: Machine Down'}
                        </span>
                      )}
                    </td>

                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontWeight: 700, color: '#64748b' }}>₹</span>
                        <input
                          type="number"
                          min="0"
                          value={servicePriceEdits[srv.service_id] ?? String(srv.price ?? 0)}
                          onChange={(e) => setServicePriceEdits(prev => ({ ...prev, [srv.service_id]: e.target.value }))}
                          style={{
                            width: '78px',
                            padding: '4px 8px',
                            border: '1px solid #cbd5e1',
                            borderRadius: '6px',
                            fontSize: '13px',
                            fontWeight: 600
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveServicePrice(srv)}
                          title="Save Fee Amount"
                          style={{
                            background: '#f0fdfa',
                            border: '1px solid #99f6e4',
                            color: '#0f766e',
                            borderRadius: '6px',
                            padding: '4px 8px',
                            fontSize: '11px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px'
                          }}
                        >
                          <Save size={11} />
                          <span>{srv.configured ? 'Save' : 'Publish'}</span>
                        </button>
                      </div>
                    </td>

                    <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <button
                          onClick={() => handleToggleService(srv.service_id, srv.available, srv.configured)}
                          className="btn-secondary"
                          style={{ padding: '4px 10px', fontSize: '11px', borderRadius: '6px' }}
                        >
                          {!srv.configured ? 'Publish Available' : srv.available ? 'Mark Machine Down' : 'Mark Operational'}
                        </button>
                        {srv.configured && (
                          <button
                            onClick={() => handleUnlistService(srv.service_id, srv.name)}
                            title="Unlist from public search"
                            style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '4px' }}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: ACTIVE HOLDS */}
      {activeTab === 'holds' && (
        <div>
          {reservations.length === 0 ? (
            <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '48px 24px', textAlign: 'center' }}>
              <Ticket size={32} color="#94a3b8" style={{ margin: '0 auto 12px' }} />
              <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>No Active Patient Holds</h3>
              <p style={{ fontSize: '13px', color: '#64748b', marginTop: '4px' }}>
                When patients reserve medicines online, their 6-digit verification codes, quantities, and amounts appear here.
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
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                          {res.medicine_name || 'Prescription Medicine'}
                        </span>
                        <span style={{ fontSize: '12px', background: '#f1f5f9', padding: '2px 8px', borderRadius: '6px', fontWeight: 600 }}>
                          Qty: {res.quantity || 1}
                        </span>
                        {res.total_amount !== null && res.total_amount !== undefined && (
                          <span style={{ fontSize: '12px', background: '#f0fdfa', color: '#0f766e', padding: '2px 8px', borderRadius: '6px', fontWeight: 700 }}>
                            {res.total_amount === 0 ? 'Free (₹0)' : `Amount: ₹${res.total_amount}`}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                        Patient: {res.patient_name || 'Walk-in Patient'} {res.patient_phone ? `• Phone: ${res.patient_phone}` : ''} • Status: {res.status}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                      <div style={{
                        background: isCollected ? '#dcfce7' : '#0f766e',
                        color: isCollected ? '#166534' : '#ffffff',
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
                          ✓ Dispense / Process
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
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '16px'
        }}>
          <div style={{ background: '#ffffff', borderRadius: '16px', width: '100%', maxWidth: '480px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)', overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>Add Medicine to Facility Stock</h3>
              <button onClick={() => setShowAddModal(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveMedicine} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', background: '#f1f5f9', borderRadius: '8px', padding: '3px', border: '1px solid #e2e8f0' }}>
                <button
                  type="button"
                  onClick={() => setIsCustomMed(false)}
                  style={{
                    flex: 1, padding: '6px', borderRadius: '6px', border: 'none',
                    background: !isCustomMed ? '#ffffff' : 'transparent',
                    color: !isCustomMed ? '#0f766e' : '#64748b',
                    fontWeight: !isCustomMed ? 700 : 500, fontSize: '12px', cursor: 'pointer'
                  }}
                >
                  Pick from Catalog
                </button>
                <button
                  type="button"
                  onClick={() => setIsCustomMed(true)}
                  style={{
                    flex: 1, padding: '6px', borderRadius: '6px', border: 'none',
                    background: isCustomMed ? '#ffffff' : 'transparent',
                    color: isCustomMed ? '#0f766e' : '#64748b',
                    fontWeight: isCustomMed ? 700 : 500, fontSize: '12px', cursor: 'pointer'
                  }}
                >
                  Create Custom Drug
                </button>
              </div>

              {!isCustomMed ? (
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Select Medicine</label>
                  <select
                    className="input-field"
                    onChange={(e) => setSelectedCatalogMed(catalogMedicines.find(m => m.id === e.target.value))}
                    defaultValue=""
                    required
                  >
                    <option value="" disabled>Choose a medicine from reference list...</option>
                    {catalogMedicines.map(m => (
                      <option key={m.id} value={m.id}>
                        {m.brand_name} ({m.generic_name}) {m.strength ? `- ${m.strength}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Brand / Drug Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Paracetamol 650 / Augmentin 625"
                      value={customBrand}
                      onChange={(e) => setCustomBrand(e.target.value)}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Generic Salt / Composition</label>
                    <input
                      type="text"
                      placeholder="e.g. Paracetamol IP 650mg"
                      value={customGeneric}
                      onChange={(e) => setCustomGeneric(e.target.value)}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Dosage Form</label>
                    <select value={customForm} onChange={(e) => setCustomForm(e.target.value)} className="input-field">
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

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Stock Status</label>
                  <select value={newMedStatus} onChange={(e) => setNewMedStatus(e.target.value)} className="input-field">
                    <option value="in_stock">In Stock</option>
                    <option value="low">Low Stock</option>
                    <option value="out_of_stock">Out of Stock</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Quantity (Units / Strips)</label>
                  <input type="number" min="0" required value={newMedQty} onChange={(e) => setNewMedQty(e.target.value)} className="input-field" />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Amount / Price (₹ per unit, 0 = Free)</label>
                  <input type="number" min="0" step="0.5" required value={newMedPrice} onChange={(e) => setNewMedPrice(e.target.value)} className="input-field" />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Batch No. (Optional)</label>
                  <input type="text" placeholder="e.g. B-2026-X" value={newMedBatch} onChange={(e) => setNewMedBatch(e.target.value)} className="input-field" />
                </div>
              </div>

              <button type="submit" disabled={savingMed} className="btn-primary" style={{ padding: '10px', marginTop: '6px' }}>
                {savingMed ? 'Saving to Stock...' : 'Save to Inventory'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* EDIT QUANTITY & AMOUNT MODAL */}
      {editingItem && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '16px'
        }}>
          <div style={{ background: '#ffffff', borderRadius: '16px', width: '100%', maxWidth: '420px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)', overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>Edit Quantity &amp; Amount</h3>
                <div style={{ fontSize: '12px', color: '#64748b' }}>{editingItem.brand_name}</div>
              </div>
              <button onClick={() => setEditingItem(null)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Stock Status</label>
                <select value={editStatus} onChange={(e) => setEditStatus(e.target.value)} className="input-field">
                  <option value="in_stock">In Stock</option>
                  <option value="low">Low Stock</option>
                  <option value="out_of_stock">Out of Stock</option>
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Quantity (Units)</label>
                  <input type="number" min="0" value={editQty} onChange={(e) => setEditQty(e.target.value)} className="input-field" />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Amount / Price (₹)</label>
                  <input type="number" min="0" step="0.5" value={editPrice} onChange={(e) => setEditPrice(e.target.value)} className="input-field" />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Batch No. (Optional)</label>
                <input type="text" value={editBatch} onChange={(e) => setEditBatch(e.target.value)} className="input-field" />
              </div>

              <button type="submit" disabled={savingEdit} className="btn-primary" style={{ padding: '10px', marginTop: '4px' }}>
                {savingEdit ? 'Updating...' : 'Save Changes'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ADD DIAGNOSTIC SERVICE MODAL */}
      {showAddServiceModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '16px'
        }}>
          <div style={{ background: '#ffffff', borderRadius: '16px', width: '100%', maxWidth: '440px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)', overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>Add Diagnostic Service</h3>
              <button onClick={() => setShowAddServiceModal(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveService} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Test / Service Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ultrasound Abdomen / Thyroid Profile"
                  value={newServiceName}
                  onChange={(e) => setNewServiceName(e.target.value)}
                  className="input-field"
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Department / Category</label>
                <select value={newServiceCategory} onChange={(e) => setNewServiceCategory(e.target.value)} className="input-field">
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
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Fee / Amount (₹, 0 = Free)</label>
                  <input type="number" min="0" value={newServicePrice} onChange={(e) => setNewServicePrice(e.target.value)} className="input-field" />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Machine Status</label>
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

              <button type="submit" disabled={savingService} className="btn-primary" style={{ padding: '10px', marginTop: '6px' }}>
                {savingService ? 'Saving...' : 'Add Diagnostic Service'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* EXCEL UPLOAD MODAL */}
      {showExcelModal && (
        <ExcelUploadModal
          facilityId={activeFacility.id}
          onClose={() => setShowExcelModal(false)}
          onSuccess={() => refreshAllData(activeFacility.id)}
        />
      )}
    </div>
  );
}
