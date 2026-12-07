import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { apiClient } from '../../services/api';
import { getTranslatedErrorMessage } from '../../lib/errorMessages';
import ExcelUploadModal from './ExcelUploadModal';
import {
  Building2, Search, Plus, Trash2, CheckCircle2, Clock,
  AlertTriangle, RefreshCw, MapPin, Phone, Ticket, Check, X,
  FileSpreadsheet, Microscope, Save, LogOut, CalendarCheck2, PackageCheck
} from 'lucide-react';

const ENABLE_DIAGNOSTICS = import.meta.env.VITE_ENABLE_DIAGNOSTICS === 'true';

const DEMO_STAFF_ACCOUNTS = [
  { id: 'F1', label: 'F1 · Arogya Jan Aushadhi', email: 'kendra.jayanagar@swasthya.demo' },
  { id: 'F2', label: 'F2 · Sanjeevini PHC', email: 'phc.hebbal@swasthya.demo' },
  { id: 'F3', label: 'F3 · Nirmaya 24x7 Pharmacy', email: 'nirmaya.indiranagar@swasthya.demo' },
  { id: 'F4', label: 'F4 · City General Hospital', email: 'cgh.pharmacy@swasthya.demo' }
];

const DEFAULT_OPENING_HOURS = {
  timezone: 'Asia/Kolkata',
  is_24x7: false,
  mon: { open: '09:00', close: '21:00', closed: false },
  tue: { open: '09:00', close: '21:00', closed: false },
  wed: { open: '09:00', close: '21:00', closed: false },
  thu: { open: '09:00', close: '21:00', closed: false },
  fri: { open: '09:00', close: '21:00', closed: false },
  sat: { open: '09:00', close: '21:00', closed: false },
  sun: { open: '10:00', close: '14:00', closed: false }
};

function buildOpeningHours(is24x7, openTime, closeTime) {
  if (is24x7) return { timezone: 'Asia/Kolkata', is_24x7: true };
  return {
    timezone: 'Asia/Kolkata',
    is_24x7: false,
    mon: { open: openTime, close: closeTime, closed: false },
    tue: { open: openTime, close: closeTime, closed: false },
    wed: { open: openTime, close: closeTime, closed: false },
    thu: { open: openTime, close: closeTime, closed: false },
    fri: { open: openTime, close: closeTime, closed: false },
    sat: { open: openTime, close: closeTime, closed: false },
    sun: { open: openTime, close: closeTime, closed: false }
  };
}

export default function FacilityView({ t, user, demoMode = false, onUserLogin, onLogout }) {
  const [authTab, setAuthTab] = useState('login'); // 'login' | 'register' | 'join'
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [joinNotice, setJoinNotice] = useState('');
  const [joinFacilityId, setJoinFacilityId] = useState('F1');

  // Registration Form
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [facilityName, setFacilityName] = useState('');
  const [facilityType, setFacilityType] = useState('private_pharmacy');
  const [facilityAddress, setFacilityAddress] = useState('');
  const [facilityPhone, setFacilityPhone] = useState('');
  const [regIs24x7, setRegIs24x7] = useState(false);
  const [regOpenTime, setRegOpenTime] = useState('09:00');
  const [regCloseTime, setRegCloseTime] = useState('21:00');
  const [facilityLat, setFacilityLat] = useState('');
  const [facilityLng, setFacilityLng] = useState('');
  const [geoDetecting, setGeoDetecting] = useState(false);
  const [geoMessage, setGeoMessage] = useState('');

  // Facility Dashboard State
  const [activeFacility, setActiveFacility] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [diagnosticServices, setDiagnosticServices] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [searchFilter, setSearchFilter] = useState('');
  const [activeTab, setActiveTab] = useState('today'); // 'today' | 'stock' | 'collect' | 'hours' | 'diagnostics'
  const [statusBanner, setStatusBanner] = useState(null);

  // Stock Update Workspace staged edits & verify unchanged marks
  const [stagedChanges, setStagedChanges] = useState({});
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [submittingBatch, setSubmittingBatch] = useState(false);

  // Pickup Code Lookup & Desk
  const [pickupCodeInput, setPickupCodeInput] = useState('');
  const [lookupHold, setLookupHold] = useState(null);
  const [dispenseStatus, setDispenseStatus] = useState(null);

  // Opening Hours Editor State
  const [hours24x7, setHours24x7] = useState(false);
  const [hoursOpen, setHoursOpen] = useState('09:00');
  const [hoursClose, setHoursClose] = useState('21:00');

  // Add Medicine Modal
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
  const [savingMed, setSavingMed] = useState(false);

  // Excel Modal
  const [showExcelModal, setShowExcelModal] = useState(false);

  const loadProfileAndData = async () => {
    try {
      const profile = await apiClient.getProfile();
      if (profile.facilities && profile.facilities.length > 0) {
        const fac = profile.facilities[0];
        setActiveFacility(fac);
        setHours24x7(Boolean(fac.opening_hours?.is_24x7));
        if (fac.opening_hours?.mon) {
          setHoursOpen(fac.opening_hours.mon.open || '09:00');
          setHoursClose(fac.opening_hours.mon.close || '21:00');
        }
        await refreshAllData(fac.id);
      }
    } catch (err) {
      console.error('Error loading facility profile:', err);
    }
  };

  useEffect(() => {
    if (user && user.role === 'staff') {
      loadProfileAndData();
    }
  }, [user]);

  const refreshAllData = async (facilityId) => {
    try {
      const [invData, resData] = await Promise.all([
        apiClient.getFacilityInventory(facilityId),
        apiClient.getFacilityReservations(facilityId)
      ]);
      setInventory(invData.items || []);
      setReservations(resData.reservations || []);
      setStagedChanges({});

      if (ENABLE_DIAGNOSTICS) {
        const srvData = await apiClient.getFacilityServices(facilityId);
        setDiagnosticServices(srvData.services || []);
      }
    } catch (err) {
      setStatusBanner({ success: false, message: getTranslatedErrorMessage(err, t) });
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!loginIdentifier.trim() || !loginPassword) {
      setAuthError('Enter username/email and password.');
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
      setAuthError(getTranslatedErrorMessage(err, t));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleDetectGPS = () => {
    setGeoDetecting(true);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setFacilityLat(pos.coords.latitude.toFixed(6));
          setFacilityLng(pos.coords.longitude.toFixed(6));
          setGeoMessage('Captured device GPS coordinates.');
          setGeoDetecting(false);
        },
        () => {
          setFacilityLat('12.929800');
          setFacilityLng('77.583800');
          setGeoMessage('Set default Bengaluru coordinates.');
          setGeoDetecting(false);
        },
        { timeout: 4000 }
      );
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!regUsername.trim() || !regPassword || !facilityName.trim() || !facilityAddress.trim() || !facilityPhone.trim()) {
      setAuthError('Complete username, password, facility name, address, phone, and hours.');
      return;
    }
    setAuthLoading(true);
    setAuthError(null);
    try {
      const openingHours = buildOpeningHours(regIs24x7, regOpenTime, regCloseTime);
      const res = await apiClient.register({
        username: regUsername.trim().toLowerCase(),
        email: regEmail.trim().toLowerCase() || undefined,
        password: regPassword,
        name: regName.trim() || facilityName.trim(),
        role: 'staff',
        facilityName: facilityName.trim(),
        facilityType,
        facilityAddress: facilityAddress.trim(),
        facilityPhone: facilityPhone.trim(),
        opening_hours: openingHours,
        facilityLat: facilityLat ? parseFloat(facilityLat) : 12.9298,
        facilityLng: facilityLng ? parseFloat(facilityLng) : 77.5838
      });
      if (onUserLogin) onUserLogin(res.user);
      if (res.facilities && res.facilities.length > 0) {
        setActiveFacility(res.facilities[0]);
        await refreshAllData(res.facilities[0].id);
      }
    } catch (err) {
      setAuthError(getTranslatedErrorMessage(err, t));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRequestJoin = async (e) => {
    e.preventDefault();
    if (!regUsername.trim() || !regPassword || !joinFacilityId.trim()) {
      setAuthError('Enter facility ID, username/email, and password.');
      return;
    }
    setAuthLoading(true);
    setAuthError(null);
    setJoinNotice('');
    try {
      const res = await apiClient.register({
        username: regUsername.trim().toLowerCase(),
        email: regEmail.trim().toLowerCase() || undefined,
        password: regPassword,
        name: regName.trim() || regUsername.trim(),
        role: 'staff',
        facilityId: joinFacilityId.trim()
      });
      setJoinNotice(res.message || 'Join request submitted for administrator approval.');
    } catch (err) {
      setAuthError(getTranslatedErrorMessage(err, t));
    } finally {
      setAuthLoading(false);
    }
  };

  // Priority ordering: Stale -> Aging -> Low Stock -> Active Holds -> Fresh
  const activeHoldMedIds = new Set(
    reservations.filter(r => ['pending', 'confirmed'].includes(r.status)).map(r => r.medicine_id)
  );

  const orderedInventory = [...inventory].sort((a, b) => {
    const scorePriority = (item) => {
      if (item.freshness === 'stale' || item.freshness === 'unknown') return 0;
      if (item.freshness === 'aging') return 1;
      if (item.status === 'low' || item.status === 'out_of_stock') return 2;
      if (activeHoldMedIds.has(item.medicine_id)) return 3;
      return 4;
    };
    const pDiff = scorePriority(a) - scorePriority(b);
    if (pDiff !== 0) return pDiff;
    return (a.brand_name || '').localeCompare(b.brand_name || '');
  });

  const filteredInventory = orderedInventory.filter(item => {
    if (!searchFilter.trim()) return true;
    const q = searchFilter.toLowerCase();
    return (
      item.brand_name?.toLowerCase().includes(q) ||
      item.generic_name?.toLowerCase().includes(q) ||
      item.composition?.toLowerCase().includes(q)
    );
  });

  const stageUnchanged = (item) => {
    setStagedChanges(prev => ({
      ...prev,
      [item.medicine_id]: {
        medicine_id: item.medicine_id,
        brand_name: item.brand_name,
        action: 'verify_unchanged',
        quantity: item.quantity,
        unit_price: item.unit_price,
        status: item.status
      }
    }));
  };

  const stageEditField = (item, field, value) => {
    setStagedChanges(prev => {
      const curr = prev[item.medicine_id] || {
        medicine_id: item.medicine_id,
        brand_name: item.brand_name,
        action: 'update',
        quantity: item.quantity ?? 0,
        unit_price: item.unit_price ?? 0,
        status: item.status
      };
      const next = { ...curr, action: 'update', [field]: value };
      if (field === 'quantity') {
        const q = Number(value);
        if (Number.isFinite(q)) {
          next.status = q === 0 ? 'out_of_stock' : (q < 20 ? 'low' : 'in_stock');
        }
      }
      return { ...prev, [item.medicine_id]: next };
    });
  };

  const stagedList = Object.values(stagedChanges);

  const handleSubmitWorkspace = async () => {
    if (!activeFacility || stagedList.length === 0) return;
    setSubmittingBatch(true);
    setStatusBanner(null);
    try {
      const res = await apiClient.bulkUpdate(activeFacility.id, { items: stagedList });
      setShowReviewModal(false);
      setStatusBanner({ success: true, message: res.message || `Verified/updated ${stagedList.length} records.` });
      await refreshAllData(activeFacility.id);
    } catch (err) {
      setStatusBanner({ success: false, message: getTranslatedErrorMessage(err, t) });
    } finally {
      setSubmittingBatch(false);
    }
  };

  const handleLookupCode = async (e) => {
    if (e) e.preventDefault();
    const code = pickupCodeInput.trim();
    if (!/^\d{6}$/.test(code) || !activeFacility) return;
    setDispenseStatus(null);
    setLookupHold(null);
    try {
      const res = await apiClient.lookupReservationByCode(activeFacility.id, code);
      setLookupHold(res.reservation);
    } catch (err) {
      setDispenseStatus({ success: false, message: getTranslatedErrorMessage(err, t) });
    }
  };

  const handleCollectHold = async (codeOrId, isId = false) => {
    if (!activeFacility) return;
    setDispenseStatus(null);
    try {
      const res = isId
        ? await apiClient.collectReservation(codeOrId, undefined, activeFacility.id)
        : await apiClient.collectReservation('code', codeOrId, activeFacility.id);
      setDispenseStatus({ success: true, message: res.message || 'Medicine dispensed cleanly!' });
      setPickupCodeInput('');
      setLookupHold(null);
      await refreshAllData(activeFacility.id);
    } catch (err) {
      setDispenseStatus({ success: false, message: getTranslatedErrorMessage(err, t) });
    }
  };

  const handleConfirmHold = async (resId) => {
    try {
      await apiClient.confirmReservation(resId);
      setDispenseStatus({ success: true, message: 'Hold confirmed.' });
      setLookupHold(null);
      if (activeFacility) await refreshAllData(activeFacility.id);
    } catch (err) {
      setDispenseStatus({ success: false, message: getTranslatedErrorMessage(err, t) });
    }
  };

  const handleRejectHold = async (resId) => {
    const reason = window.prompt('Rejection reason (shown to patient):', 'Counter shelf discrepancy');
    if (!reason) return;
    try {
      await apiClient.rejectReservation(resId, reason);
      setDispenseStatus({ success: true, message: 'Hold rejected & reserved units released.' });
      setLookupHold(null);
      if (activeFacility) await refreshAllData(activeFacility.id);
    } catch (err) {
      setDispenseStatus({ success: false, message: getTranslatedErrorMessage(err, t) });
    }
  };

  const handleSaveHours = async (e) => {
    e.preventDefault();
    if (!activeFacility) return;
    try {
      const payload = buildOpeningHours(hours24x7, hoursOpen, hoursClose);
      await apiClient.updateFacilityHours(activeFacility.id, { opening_hours: payload });
      setStatusBanner({ success: true, message: 'Opening hours updated (Asia/Kolkata).' });
      await loadProfileAndData();
    } catch (err) {
      setStatusBanner({ success: false, message: getTranslatedErrorMessage(err, t) });
    }
  };

  const handleOpenAddModal = async () => {
    setShowAddModal(true);
    try {
      const res = await apiClient.getAllMedicines();
      setCatalogMedicines(res.medicines || []);
    } catch {}
  };

  const handleSaveMedicine = async (e) => {
    e.preventDefault();
    if (!activeFacility) return;
    setSavingMed(true);
    try {
      const payload = {
        status: newMedStatus,
        quantity: parseInt(newMedQty, 10) || 0,
        unit_price: parseFloat(newMedPrice) || 0
      };
      if (isCustomMed || !selectedCatalogMed) {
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
      alert(getTranslatedErrorMessage(err, t));
    } finally {
      setSavingMed(false);
    }
  };

  const handleDeleteMedicine = async (medicineId, brandName) => {
    if (!activeFacility || !window.confirm(`Remove ${brandName}?`)) return;
    try {
      await apiClient.deleteInventoryItem(activeFacility.id, medicineId);
      await refreshAllData(activeFacility.id);
    } catch (err) {
      alert(getTranslatedErrorMessage(err, t));
    }
  };

  if (!user || user.role !== 'staff') {
    return (
      <div style={{ maxWidth: '580px', margin: '28px auto', padding: '0 14px' }}>
        <div style={{ marginBottom: '12px' }}>
          <Link to="/" style={{ fontSize: '13px', fontWeight: 700, color: '#0f766e', textDecoration: 'none' }}>
            &larr; Back to Patient Search
          </Link>
        </div>

        <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 4px 12px rgba(15, 23, 42, 0.05)', overflow: 'hidden' }}>
          <div style={{ padding: '22px 20px 16px', borderBottom: '1px solid #f1f5f9', textAlign: 'center' }}>
            <Building2 size={28} color="#0f766e" style={{ margin: '0 auto 8px' }} aria-hidden="true" />
            <h1 style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>
              {t?.nav_facility_portal || 'Pharmacy Staff Portal'}
            </h1>
            <p style={{ fontSize: '13px', color: '#475569', marginTop: '4px' }}>
              Verify shelf stock freshness, review CSV imports, and fulfill pickup reservations.
            </p>
            <div style={{ display: 'flex', background: '#f1f5f9', borderRadius: '10px', padding: '4px', marginTop: '14px', gap: '4px', flexWrap: 'wrap' }}>
              <button type="button" onClick={() => { setAuthTab('login'); setAuthError(null); }} style={{ flex: 1, minHeight: '38px', padding: '6px 8px', borderRadius: '8px', border: 'none', background: authTab === 'login' ? '#fff' : 'transparent', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}>
                {t?.fac_tab_signin || 'Sign In'}
              </button>
              <button type="button" onClick={() => { setAuthTab('join'); setAuthError(null); }} style={{ flex: 1, minHeight: '38px', padding: '6px 8px', borderRadius: '8px', border: 'none', background: authTab === 'join' ? '#fff' : 'transparent', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}>
                Request to Join
              </button>
              <button type="button" onClick={() => { setAuthTab('register'); setAuthError(null); }} style={{ flex: 1, minHeight: '38px', padding: '6px 8px', borderRadius: '8px', border: 'none', background: authTab === 'register' ? '#fff' : 'transparent', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}>
                {t?.fac_tab_register || 'New Pharmacy'}
              </button>
            </div>
          </div>

          <div style={{ padding: '20px' }}>
            {authError && (
              <div role="alert" style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', padding: '10px 12px', borderRadius: '8px', fontSize: '13px', marginBottom: '14px', fontWeight: 600 }}>
                {authError}
              </div>
            )}

            {joinNotice && (
              <div role="status" style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', padding: '10px 12px', borderRadius: '8px', fontSize: '13px', marginBottom: '14px', fontWeight: 700 }}>
                {joinNotice}
              </div>
            )}

            {authTab === 'login' && (
              <>
                <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div>
                    <label htmlFor="staff-login-user" style={{ display: 'block', fontSize: '13px', fontWeight: 700, marginBottom: '4px' }}>
                      {t?.fac_label_identifier || 'Email or Username'}
                    </label>
                    <input
                      id="staff-login-user"
                      name="username"
                      type="text"
                      autoComplete="username"
                      required
                      value={loginIdentifier}
                      onChange={(e) => setLoginIdentifier(e.target.value)}
                      style={{ width: '100%', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', minHeight: '44px' }}
                    />
                  </div>
                  <div>
                    <label htmlFor="staff-login-pass" style={{ display: 'block', fontSize: '13px', fontWeight: 700, marginBottom: '4px' }}>
                      {t?.fac_label_password || 'Password'}
                    </label>
                    <input
                      id="staff-login-pass"
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      style={{ width: '100%', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', minHeight: '44px' }}
                    />
                  </div>
                  <button type="submit" disabled={authLoading} className="btn-primary" style={{ width: '100%', borderRadius: '10px' }}>
                    {authLoading ? 'Signing in...' : (t?.fac_btn_signin || 'Sign In to Facility Portal')}
                  </button>
                </form>

                {demoMode && (
                  <div data-testid="demo-staff-accounts-box" style={{ marginTop: '16px', padding: '12px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: '12px', fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>
                      Demo Staff Accounts (F1–F4 · password from DEMO_PASSWORD)
                    </div>
                    <div style={{ display: 'grid', gap: '6px' }}>
                      {DEMO_STAFF_ACCOUNTS.map(acc => (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => setLoginIdentifier(acc.email)}
                          style={{ textAlign: 'left', background: '#fff', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '8px 10px', fontSize: '12px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}
                        >
                          <strong style={{ color: '#0f172a' }}>{acc.label}</strong>
                          <code style={{ color: '#0f766e' }}>{acc.email}</code>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {authTab === 'join' && (
              <form onSubmit={handleRequestJoin} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <p style={{ fontSize: '12px', color: '#475569' }}>
                  Request access to an existing pharmacy. An administrator must approve your account before you can edit stock.
                </p>
                <input type="text" required placeholder="Existing Facility ID (e.g. F1, F2, F3, F4)" value={joinFacilityId} onChange={(e) => setJoinFacilityId(e.target.value)} style={{ padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', minHeight: '44px' }} />
                <input type="text" required placeholder="Your Full Name" value={regName} onChange={(e) => setRegName(e.target.value)} style={{ padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', minHeight: '44px' }} />
                <input type="email" placeholder="Work Email" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} style={{ padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', minHeight: '44px' }} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <input type="text" required placeholder="Username (min 3)" value={regUsername} onChange={(e) => setRegUsername(e.target.value)} style={{ padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', minHeight: '44px' }} />
                  <input type="password" required placeholder="Password (min 6)" value={regPassword} onChange={(e) => setRegPassword(e.target.value)} style={{ padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', minHeight: '44px' }} />
                </div>
                <button type="submit" disabled={authLoading} className="btn-primary" style={{ width: '100%' }}>
                  {authLoading ? 'Submitting...' : 'Submit Join Request'}
                </button>
              </form>
            )}

            {authTab === 'register' && (
              <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <p style={{ fontSize: '12px', color: '#475569' }}>
                  New pharmacy registrations start as <strong>Pending Approval</strong> and cannot publish live inventory until verified by an administrator.
                </p>
                <input type="text" required placeholder="Staff Name" value={regName} onChange={(e) => setRegName(e.target.value)} style={{ padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', minHeight: '44px' }} />
                <input type="email" placeholder="Staff Email" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} style={{ padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', minHeight: '44px' }} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <input type="text" required placeholder="Username (min 3)" autoComplete="username" value={regUsername} onChange={(e) => setRegUsername(e.target.value)} style={{ padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', minHeight: '44px' }} />
                  <input type="password" required placeholder="Password (min 6)" autoComplete="new-password" value={regPassword} onChange={(e) => setRegPassword(e.target.value)} style={{ padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', minHeight: '44px' }} />
                </div>
                <input type="text" required placeholder="Pharmacy / Hospital Name" value={facilityName} onChange={(e) => setFacilityName(e.target.value)} style={{ padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', minHeight: '44px' }} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <select value={facilityType} onChange={(e) => setFacilityType(e.target.value)} style={{ padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', minHeight: '44px' }}>
                    <option value="private_pharmacy">Retail Pharmacy</option>
                    <option value="jan_aushadhi">Jan Aushadhi Kendra</option>
                    <option value="phc">PHC Dispensary</option>
                    <option value="govt_hospital">Govt Hospital</option>
                  </select>
                  <input type="tel" required placeholder="Pharmacy Phone (+91...)" value={facilityPhone} onChange={(e) => setFacilityPhone(e.target.value)} style={{ padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', minHeight: '44px' }} />
                </div>
                <input type="text" required placeholder="Complete Address" value={facilityAddress} onChange={(e) => setFacilityAddress(e.target.value)} style={{ padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', minHeight: '44px' }} />
                <div style={{ background: '#f8fafc', padding: '10px', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }}>
                  <div style={{ fontWeight: 700, marginBottom: '6px' }}>Opening Hours (Required — Asia/Kolkata)</div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                    <input type="checkbox" checked={regIs24x7} onChange={(e) => setRegIs24x7(e.target.checked)} />
                    <span>Open 24×7</span>
                  </label>
                  {!regIs24x7 && (
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <input type="time" value={regOpenTime} onChange={(e) => setRegOpenTime(e.target.value)} style={{ padding: '6px', border: '1px solid #cbd5e1', borderRadius: '6px' }} />
                      <span>to</span>
                      <input type="time" value={regCloseTime} onChange={(e) => setRegCloseTime(e.target.value)} style={{ padding: '6px', border: '1px solid #cbd5e1', borderRadius: '6px' }} />
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <button type="button" onClick={handleDetectGPS} disabled={geoDetecting} className="btn-secondary" style={{ fontSize: '12px', padding: '6px 10px', borderRadius: '8px' }}>
                    <MapPin size={13} /> {geoDetecting ? 'Detecting...' : 'Capture GPS'}
                  </button>
                  {geoMessage && <span style={{ fontSize: '11px', color: '#0f766e' }}>{geoMessage}</span>}
                </div>
                <button type="submit" disabled={authLoading} className="btn-primary" style={{ width: '100%', borderRadius: '10px' }}>
                  {authLoading ? 'Registering...' : 'Register Facility Request'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  const staleCount = inventory.filter(i => i.freshness === 'stale' || i.freshness === 'unknown').length;
  const agingCount = inventory.filter(i => i.freshness === 'aging').length;
  const lowOutCount = inventory.filter(i => i.status === 'low' || i.status === 'out_of_stock').length;
  const pendingConfirmList = reservations.filter(r => r.status === 'pending');
  const activeHoldsList = reservations.filter(r => ['pending', 'confirmed'].includes(r.status));
  const expiringSoonList = activeHoldsList.filter(r => {
    const exp = new Date(r.expires_at || r.hold_expires_at).getTime();
    return exp - Date.now() <= 60 * 60000;
  });
  const isFacilityVerified = activeFacility?.status === 'verified';

  const staffTabs = [
    { id: 'today', label: 'Today', icon: Clock },
    { id: 'stock', label: 'Stock', icon: PackageCheck },
    { id: 'collect', label: 'Collect', icon: Ticket },
    { id: 'hours', label: 'More', icon: CalendarCheck2 }
  ];

  return (
    <div style={{ maxWidth: '1180px', margin: '0 auto', padding: '16px 14px 88px' }}>
      {/* Top Staff Header */}
      <header style={{
        background: '#ffffff',
        borderRadius: '16px',
        border: '1px solid #e2e8f0',
        padding: '16px 18px',
        marginBottom: '14px',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px'
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: '19px', fontWeight: 800, color: '#0f172a', margin: 0 }}>{activeFacility?.name}</h1>
            <span className={isFacilityVerified ? 'badge-instock' : 'badge-low'}>
              {isFacilityVerified ? 'Verified Pharmacy' : activeFacility?.status === 'suspended' ? 'Suspended' : 'Pending Approval'}
            </span>
          </div>
          <div style={{ fontSize: '12px', color: '#475569', marginTop: '4px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <span><MapPin size={12} style={{ display: 'inline' }} /> {activeFacility?.address}</span>
            <span><Phone size={12} style={{ display: 'inline' }} /> {activeFacility?.phone}</span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <button type="button" disabled={!isFacilityVerified} onClick={() => setShowExcelModal(true)} className="btn-secondary" style={{ fontSize: '12px', padding: '8px 12px', minHeight: '40px' }}>
            <FileSpreadsheet size={14} color="#0f766e" /> <span>Excel / CSV Import</span>
          </button>
          <button type="button" disabled={!isFacilityVerified} onClick={handleOpenAddModal} className="btn-primary" style={{ fontSize: '12px', padding: '8px 14px', minHeight: '40px' }}>
            <Plus size={14} /> <span>Add Medicine</span>
          </button>
          {onLogout && (
            <button type="button" onClick={onLogout} className="btn-secondary" style={{ fontSize: '12px', padding: '8px 10px', minHeight: '40px' }}>
              <LogOut size={14} /> <span>Sign Out</span>
            </button>
          )}
        </div>
      </header>

      {!isFacilityVerified && (
        <div role="alert" style={{ background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', padding: '12px 16px', borderRadius: '12px', fontSize: '13px', fontWeight: 700, marginBottom: '14px' }}>
          Your facility status is <strong>{activeFacility?.status || 'pending'}</strong>. Stock publishing and CSV imports remain locked until an administrator approves your pharmacy.
        </div>
      )}

      {/* Desktop Staff Tabs (Today | Stock | Collect | More) */}
      <nav aria-label="Staff Desktop Navigation" className="desktop-nav-links" style={{ marginBottom: '16px', background: '#ffffff', padding: '6px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
        {staffTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={`staff-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              style={{
                flex: 1,
                minHeight: '44px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                border: 'none',
                borderRadius: '8px',
                background: active ? '#0f766e' : 'transparent',
                color: active ? '#ffffff' : '#334155',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer'
              }}
            >
              <Icon size={15} aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
        {ENABLE_DIAGNOSTICS && (
          <button type="button" onClick={() => setActiveTab('diagnostics')} style={{ minHeight: '44px', padding: '0 12px', border: 'none', borderRadius: '8px', background: activeTab === 'diagnostics' ? '#0f766e' : 'transparent', color: activeTab === 'diagnostics' ? '#fff' : '#334155', fontWeight: 700 }}>
            <Microscope size={14} /> Diagnostics
          </button>
        )}
      </nav>

      {statusBanner && (
        <div role="status" style={{
          marginBottom: '14px',
          padding: '12px 16px',
          borderRadius: '10px',
          fontSize: '13px',
          fontWeight: 700,
          background: statusBanner.success ? '#ecfdf5' : '#fef2f2',
          color: statusBanner.success ? '#065f46' : '#991b1b',
          border: `1px solid ${statusBanner.success ? '#a7f3d0' : '#fecaca'}`
        }}>
          {statusBanner.message}
        </div>
      )}

      {/* TAB: TODAY (PRIORITY QUEUES) */}
      {activeTab === 'today' && (
        <div style={{ display: 'grid', gap: '16px' }}>
          <section aria-label="What needs attention" data-testid="staff-priority-cards" style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: '12px'
          }}>
            <button
              type="button"
              onClick={() => setActiveTab('collect')}
              style={{ textAlign: 'left', background: pendingConfirmList.length > 0 ? '#f0fdfa' : '#ffffff', border: '1.5px solid #99f6e4', borderRadius: '14px', padding: '14px 16px', cursor: 'pointer' }}
            >
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f766e' }}>1. Awaiting Confirmation / Expiring</div>
              <div style={{ fontSize: '26px', fontWeight: 900, color: '#0f172a', marginTop: '2px' }}>{activeHoldsList.length}</div>
              <div style={{ fontSize: '11px', color: '#475569' }}>{pendingConfirmList.length} pending · {expiringSoonList.length} expiring &lt;60m</div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('stock')}
              style={{ textAlign: 'left', background: staleCount > 0 ? '#fffbeb' : '#ffffff', border: '1.5px solid #fde68a', borderRadius: '14px', padding: '14px 16px', cursor: 'pointer' }}
            >
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#92400e' }}>2. Stale / Unverified Stock</div>
              <div style={{ fontSize: '26px', fontWeight: 900, color: '#b45309', marginTop: '2px' }}>{staleCount}</div>
              <div style={{ fontSize: '11px', color: '#475569' }}>{agingCount} aging (24–48h) queued next</div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('stock')}
              style={{ textAlign: 'left', background: lowOutCount > 0 ? '#fef2f2' : '#ffffff', border: '1.5px solid #fecaca', borderRadius: '14px', padding: '14px 16px', cursor: 'pointer' }}
            >
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#991b1b' }}>3. Low / Out-of-Stock Items</div>
              <div style={{ fontSize: '26px', fontWeight: 900, color: '#b91c1c', marginTop: '2px' }}>{lowOutCount}</div>
              <div style={{ fontSize: '11px', color: '#475569' }}>Tap to inspect &amp; verify stock workspace</div>
            </button>
          </section>

          <section className="card-surface" style={{ padding: '16px', display: 'grid', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <h2 style={{ fontSize: '16px', fontWeight: 800 }}>Active Reservations Queue ({activeHoldsList.length})</h2>
              <button type="button" onClick={() => setActiveTab('collect')} className="btn-primary" style={{ minHeight: '38px', fontSize: '13px' }}>
                Open Pickup Desk
              </button>
            </div>
            {activeHoldsList.length === 0 ? (
              <p style={{ fontSize: '13px', color: '#475569' }}>No active reservations right now.</p>
            ) : (
              activeHoldsList.slice(0, 5).map(r => (
                <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', padding: '10px 12px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                  <div>
                    <strong style={{ fontSize: '14px' }}>{r.medicine_name} &times; {r.quantity}</strong>
                    <div style={{ fontSize: '12px', color: '#475569' }}>
                      Code: <strong>{r.code || r.pickup_code}</strong> · {r.patient_nickname || 'Guest'} · Expires {new Date(r.expires_at || r.hold_expires_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                  <button type="button" onClick={() => setActiveTab('collect')} className="btn-secondary" style={{ minHeight: '36px', fontSize: '12px' }}>
                    Handle
                  </button>
                </div>
              ))
            )}
          </section>
        </div>
      )}

      {/* TAB: COLLECT (PICKUP DESK + FULL RESERVATION QUEUE) */}
      {activeTab === 'collect' && (
        <div style={{ display: 'grid', gap: '16px' }}>
          <section aria-label="Pickup Code Lookup" style={{
            background: '#ffffff',
            border: '2px solid #0f766e',
            borderRadius: '14px',
            padding: '16px 18px'
          }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Ticket size={22} color="#0f766e" />
                <div>
                  <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>Pickup Code Lookup &amp; Collect</div>
                  <div style={{ fontSize: '12px', color: '#475569' }}>Scoped strictly to your facility and rate-limited.</div>
                </div>
              </div>

              <form onSubmit={handleLookupCode} style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  aria-label="6-digit pickup code"
                  placeholder="6-Digit Code"
                  value={pickupCodeInput}
                  onChange={(e) => setPickupCodeInput(e.target.value.replace(/\D/g, ''))}
                  style={{ width: '148px', padding: '8px 12px', borderRadius: '8px', border: '1.5px solid #cbd5e1', fontFamily: 'monospace', fontWeight: 800, fontSize: '16px', letterSpacing: '2px', textAlign: 'center', minHeight: '44px' }}
                />
                <button type="submit" disabled={pickupCodeInput.length !== 6} className="btn-secondary" style={{ borderRadius: '8px', padding: '8px 14px', minHeight: '44px' }}>
                  <Search size={14} /> Find Reservation
                </button>
                <button type="button" disabled={pickupCodeInput.length !== 6} onClick={() => handleCollectHold(pickupCodeInput, false)} className="btn-primary" style={{ borderRadius: '8px', padding: '8px 14px', minHeight: '44px' }}>
                  <Check size={14} /> Collect Now
                </button>
              </form>
            </div>

            {lookupHold && (
              <div data-testid="lookup-hold-preview" style={{ marginTop: '12px', background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: '10px', padding: '12px 14px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: '14px', color: '#0f172a' }}>
                    {lookupHold.medicine_name} &times; {lookupHold.quantity} — Status: <span style={{ textTransform: 'uppercase', color: '#0f766e' }}>{lookupHold.status}</span>
                  </div>
                  <div style={{ fontSize: '12px', color: '#475569' }}>
                    Patient name: {lookupHold.patient_nickname || 'Guest'} • Expires: {new Date(lookupHold.expires_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {lookupHold.status === 'pending' && (
                    <button type="button" onClick={() => handleConfirmHold(lookupHold.id)} className="btn-secondary" style={{ fontSize: '12px', borderRadius: '8px' }}>
                      Confirm
                    </button>
                  )}
                  {['pending', 'confirmed'].includes(lookupHold.status) && (
                    <>
                      <button type="button" onClick={() => handleRejectHold(lookupHold.id)} className="btn-secondary" style={{ fontSize: '12px', borderRadius: '8px', color: '#b91c1c', borderColor: '#fecaca' }}>
                        Reject
                      </button>
                      <button type="button" onClick={() => handleCollectHold(lookupHold.id, true)} className="btn-primary" style={{ fontSize: '12px', borderRadius: '8px', minHeight: '40px' }}>
                        Collect &amp; Dispense
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {dispenseStatus && (
              <div role="status" style={{
                marginTop: '12px',
                padding: '10px 14px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: 700,
                background: dispenseStatus.success ? '#ecfdf5' : '#fef2f2',
                color: dispenseStatus.success ? '#065f46' : '#991b1b',
                border: `1px solid ${dispenseStatus.success ? '#a7f3d0' : '#fecaca'}`
              }}>
                {dispenseStatus.message}
              </div>
            )}
          </section>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2 style={{ fontSize: '16px', fontWeight: 800 }}>All Facility Reservations ({reservations.length})</h2>
            {reservations.length === 0 ? (
              <div className="card-surface" style={{ padding: '28px', textAlign: 'center', color: '#475569' }}>
                No reservations yet for this facility.
              </div>
            ) : (
              reservations.map((res) => {
                const code = res.code || res.pickup_code;
                const isActionable = ['pending', 'confirmed'].includes(res.status);
                return (
                  <article key={res.id} data-testid={`staff-res-${res.id}`} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px 16px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: '15px', color: '#0f172a' }}>
                        {res.medicine_name} &times; {res.quantity} <span style={{ fontSize: '12px', fontWeight: 700, color: '#0f766e', textTransform: 'uppercase' }}>({res.status})</span>
                      </div>
                      <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>
                        Name: {res.patient_nickname || 'Guest'} • Expires: {new Date(res.expires_at || res.hold_expires_at).toLocaleString()}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ background: '#0f766e', color: '#fff', padding: '6px 12px', borderRadius: '8px', fontFamily: 'monospace', fontWeight: 900, fontSize: '16px', letterSpacing: '2px' }}>
                        {code}
                      </span>

                      {res.status === 'pending' && (
                        <button type="button" onClick={() => handleConfirmHold(res.id)} className="btn-secondary" style={{ fontSize: '12px', borderRadius: '8px', padding: '6px 12px' }}>
                          Confirm
                        </button>
                      )}

                      {isActionable && (
                        <>
                          <button type="button" onClick={() => handleRejectHold(res.id)} className="btn-secondary" style={{ fontSize: '12px', borderRadius: '8px', padding: '6px 12px', color: '#b91c1c', borderColor: '#fecaca' }}>
                            Reject
                          </button>
                          <button type="button" onClick={() => handleCollectHold(res.id, true)} className="btn-primary" style={{ fontSize: '12px', borderRadius: '8px', padding: '6px 14px', minHeight: '40px' }}>
                            Collect
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB: STOCK WORKSPACE */}
      {activeTab === 'stock' && (
        <div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '12px' }}>
            <input
              type="text"
              placeholder="Filter stock by medicine or composition..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              style={{ flex: '1 1 220px', maxWidth: '340px', padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', minHeight: '44px' }}
            />

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                disabled={!isFacilityVerified}
                onClick={() => {
                  const next = { ...stagedChanges };
                  inventory.forEach(item => {
                    if (!next[item.medicine_id]) {
                      next[item.medicine_id] = {
                        medicine_id: item.medicine_id,
                        brand_name: item.brand_name,
                        action: 'verify_unchanged',
                        quantity: item.quantity,
                        unit_price: item.unit_price,
                        status: item.status
                      };
                    }
                  });
                  setStagedChanges(next);
                }}
                className="btn-secondary"
                style={{ fontSize: '12px', borderRadius: '8px', padding: '6px 12px' }}
              >
                <RefreshCw size={13} /> Stage All Unchanged
              </button>

              {stagedList.length > 0 && (
                <button
                  type="button"
                  data-testid="submit-workspace-btn"
                  disabled={!isFacilityVerified || submittingBatch}
                  onClick={() => setShowReviewModal(true)}
                  className="btn-primary"
                  style={{ padding: '8px 16px', fontSize: '13px', borderRadius: '10px' }}
                >
                  <Save size={15} />
                  <span>{`Review & Save ${stagedList.length} Update(s)`}</span>
                </button>
              )}
            </div>
          </div>

          {stagedList.length > 0 && (
            <div data-testid="workspace-review-bar" style={{ background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: '12px', padding: '10px 14px', marginBottom: '12px', fontSize: '12px', color: '#0f172a' }}>
              <strong>Staged updates ({stagedList.length}):</strong>{' '}
              {stagedList.filter(s => s.action === 'verify_unchanged').length} verified unchanged,{' '}
              {stagedList.filter(s => s.action === 'update').length} edited quantities/prices.
              <button type="button" onClick={() => setStagedChanges({})} style={{ marginLeft: '12px', background: 'none', border: 'none', color: '#b91c1c', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline' }}>
                Discard staged
              </button>
            </div>
          )}

          <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569', fontSize: '12px', textTransform: 'uppercase' }}>
                  <th style={{ padding: '12px 14px' }}>Queue / Medicine</th>
                  <th style={{ padding: '12px 14px' }}>Status</th>
                  <th style={{ padding: '12px 14px' }}>Physical Qty</th>
                  <th style={{ padding: '12px 14px' }}>Reserved / Avail</th>
                  <th style={{ padding: '12px 14px' }}>Unit Price (₹)</th>
                  <th style={{ padding: '12px 14px' }}>Last Verified</th>
                  <th style={{ padding: '12px 14px', textAlign: 'right' }}>Verify / Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredInventory.map((item) => {
                  const staged = stagedChanges[item.medicine_id];
                  const qtyVal = staged ? staged.quantity : (item.quantity ?? '');
                  const priceVal = staged ? staged.unit_price : (item.unit_price ?? '');
                  const statusVal = staged ? staged.status : item.status;
                  const reservedVal = item.reserved_quantity || 0;
                  const availVal = qtyVal === '' || qtyVal === null ? '—' : Math.max(0, Number(qtyVal) - reservedVal);
                  const isUnverifiedOrStale = item.freshness === 'stale' || item.freshness === 'unknown';

                  return (
                    <tr
                      key={item.inventory_id || item.medicine_id}
                      data-testid={`workspace-row-${item.medicine_id}`}
                      style={{
                        borderBottom: '1px solid #f1f5f9',
                        background: staged ? '#f0fdf4' : isUnverifiedOrStale ? '#fffbeb' : '#ffffff'
                      }}
                    >
                      <td style={{ padding: '10px 14px' }}>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>{item.brand_name}</div>
                        <div style={{ fontSize: '11px', color: '#475569' }}>
                          {item.composition} {item.strength ? `• ${item.strength}` : ''} • {item.form}
                        </div>
                      </td>

                      <td style={{ padding: '10px 14px' }}>
                        <select
                          aria-label={`Status for ${item.brand_name}`}
                          value={statusVal}
                          onChange={(e) => stageEditField(item, 'status', e.target.value)}
                          style={{ padding: '5px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px', fontWeight: 700 }}
                        >
                          <option value="in_stock">In Stock</option>
                          <option value="low">Low Stock</option>
                          <option value="out_of_stock">Out of Stock</option>
                        </select>
                      </td>

                      <td style={{ padding: '10px 14px' }}>
                        <input
                          type="number"
                          min="0"
                          aria-label={`Quantity for ${item.brand_name}`}
                          value={qtyVal === null ? '' : qtyVal}
                          onChange={(e) => stageEditField(item, 'quantity', e.target.value)}
                          style={{ width: '80px', padding: '6px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: 700 }}
                        />
                      </td>

                      <td style={{ padding: '10px 14px', fontSize: '12px', color: '#334155' }}>
                        <div>Res: <strong>{reservedVal}</strong></div>
                        <div>Avail: <strong style={{ color: '#0f766e' }}>{availVal}</strong></div>
                      </td>

                      <td style={{ padding: '10px 14px' }}>
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          aria-label={`Price for ${item.brand_name}`}
                          value={priceVal === null ? '' : priceVal}
                          onChange={(e) => stageEditField(item, 'unit_price', e.target.value)}
                          style={{ width: '80px', padding: '6px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: 700 }}
                        />
                      </td>

                      <td style={{ padding: '10px 14px', fontSize: '12px' }}>
                        <span className={item.freshness === 'fresh' ? 'badge-instock' : 'badge-low'}>
                          {item.freshness === 'fresh' ? 'Fresh <24h' : item.freshness === 'aging' ? 'Aging 24–48h' : item.freshness === 'stale' ? 'Stale >48h' : 'Not Verified'}
                        </span>
                        {item.last_verified_at && (
                          <div style={{ fontSize: '11px', color: '#475569', marginTop: '2px' }}>
                            {new Date(item.last_verified_at).toLocaleString()}
                          </div>
                        )}
                      </td>

                      <td style={{ padding: '10px 14px', textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '6px', alignItems: 'center' }}>
                          <button
                            type="button"
                            onClick={() => stageUnchanged(item)}
                            className="btn-secondary"
                            style={{
                              padding: '5px 10px',
                              fontSize: '11px',
                              borderRadius: '6px',
                              minHeight: '36px',
                              background: staged?.action === 'verify_unchanged' ? '#0f766e' : '#ffffff',
                              color: staged?.action === 'verify_unchanged' ? '#ffffff' : '#0f766e',
                              borderColor: '#0f766e'
                            }}
                          >
                            {staged?.action === 'verify_unchanged' ? '✓ Staged Unchanged' : 'Verify unchanged'}
                          </button>

                          <button
                            type="button"
                            aria-label={`Delete ${item.brand_name}`}
                            onClick={() => handleDeleteMedicine(item.medicine_id, item.brand_name)}
                            style={{ background: 'none', border: 'none', color: '#475569', cursor: 'pointer', padding: '6px' }}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* REVIEW & SAVE STAGED INVENTORY MODAL */}
      {showReviewModal && (
        <div role="dialog" aria-modal="true" aria-label="Review Stock Changes" style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '14px' }}>
          <div className="card-surface" style={{ width: '100%', maxWidth: '520px', maxHeight: '85vh', overflowY: 'auto', padding: '20px', display: 'grid', gap: '12px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 800 }}>Confirm Physical Verification ({stagedList.length} items)</h2>
            <p style={{ fontSize: '13px', color: '#475569' }}>
              Review each item below before saving. Physical verification timestamps will be updated only for these confirmed entries.
            </p>
            <div style={{ maxHeight: '260px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '8px', display: 'grid', gap: '6px' }}>
              {stagedList.map(s => (
                <div key={s.medicine_id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', padding: '6px 8px', background: '#f8fafc', borderRadius: '6px' }}>
                  <strong>{s.brand_name}</strong>
                  <span>{s.action === 'verify_unchanged' ? 'Verify unchanged' : `Qty: ${s.quantity} · ₹${s.unit_price ?? '-'}`}</span>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button type="button" onClick={() => setShowReviewModal(false)} className="btn-secondary" style={{ flex: 1 }}>
                Back
              </button>
              <button
                type="button"
                data-testid="review-confirm-submit-btn"
                disabled={submittingBatch}
                onClick={handleSubmitWorkspace}
                className="btn-primary"
                style={{ flex: 2 }}
              >
                {submittingBatch ? 'Saving...' : `Confirm & Save ${stagedList.length} Items`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Nav for Staff (Today | Stock | Collect | More) */}
      <nav className="mobile-bottom-nav" aria-label="Staff Mobile Navigation">
        {staffTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              style={{
                border: 'none',
                background: '#ffffff',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '3px',
                minHeight: '56px',
                fontSize: '11px',
                fontWeight: active ? 800 : 600,
                color: active ? '#0f766e' : '#334155',
                borderTop: active ? '2px solid #0f766e' : '2px solid transparent',
                cursor: 'pointer'
              }}
            >
              <Icon size={19} aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* TAB 3: OPENING HOURS */}
      {activeTab === 'hours' && (
        <form onSubmit={handleSaveHours} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '20px', maxWidth: '520px' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a', marginBottom: '12px' }}>
            <Clock size={16} style={{ display: 'inline' }} /> Pharmacy Opening Hours (Asia/Kolkata)
          </h2>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', fontWeight: 700, fontSize: '13px' }}>
            <input type="checkbox" checked={hours24x7} onChange={(e) => setHours24x7(e.target.checked)} />
            <span>Open 24 Hours / 7 Days</span>
          </label>
          {!hours24x7 && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Daily Opening Time</label>
                <input type="time" value={hoursOpen} onChange={(e) => setHoursOpen(e.target.value)} style={{ width: '100%', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '8px' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Daily Closing Time</label>
                <input type="time" value={hoursClose} onChange={(e) => setHoursClose(e.target.value)} style={{ width: '100%', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '8px' }} />
              </div>
            </div>
          )}
          <button type="submit" className="btn-primary" style={{ borderRadius: '10px', padding: '10px 18px' }}>
            Save Opening Hours
          </button>
        </form>
      )}

      {/* ADD MEDICINE MODAL */}
      {showAddModal && (
        <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '16px' }}>
          <div style={{ background: '#ffffff', borderRadius: '16px', width: '100%', maxWidth: '480px', overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '16px', fontWeight: 800, margin: 0 }}>Add Medicine to Stock</h3>
              <button type="button" onClick={() => setShowAddModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={18} /></button>
            </div>
            <form onSubmit={handleSaveMedicine} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', background: '#f1f5f9', borderRadius: '8px', padding: '3px' }}>
                <button type="button" onClick={() => setIsCustomMed(false)} style={{ flex: 1, padding: '6px', borderRadius: '6px', border: 'none', background: !isCustomMed ? '#fff' : 'transparent', fontWeight: 700 }}>Pick Catalog</button>
                <button type="button" onClick={() => setIsCustomMed(true)} style={{ flex: 1, padding: '6px', borderRadius: '6px', border: 'none', background: isCustomMed ? '#fff' : 'transparent', fontWeight: 700 }}>Custom Drug</button>
              </div>
              {!isCustomMed ? (
                <select required defaultValue="" onChange={(e) => setSelectedCatalogMed(catalogMedicines.find(m => m.id === e.target.value))} style={{ padding: '9px', border: '1px solid #cbd5e1', borderRadius: '8px' }}>
                  <option value="" disabled>Select medicine...</option>
                  {catalogMedicines.map(m => <option key={m.id} value={m.id}>{m.brand_name} ({m.strength} {m.form})</option>)}
                </select>
              ) : (
                <>
                  <input type="text" required placeholder="Brand Name" value={customBrand} onChange={(e) => setCustomBrand(e.target.value)} style={{ padding: '9px', border: '1px solid #cbd5e1', borderRadius: '8px' }} />
                  <input type="text" placeholder="Composition / Generic Salt" value={customGeneric} onChange={(e) => setCustomGeneric(e.target.value)} style={{ padding: '9px', border: '1px solid #cbd5e1', borderRadius: '8px' }} />
                  <select value={customForm} onChange={(e) => setCustomForm(e.target.value)} style={{ padding: '9px', border: '1px solid #cbd5e1', borderRadius: '8px' }}>
                    <option value="tablet">Tablet</option>
                    <option value="capsule">Capsule</option>
                    <option value="syrup">Syrup</option>
                    <option value="injection">Injection</option>
                  </select>
                </>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                <select value={newMedStatus} onChange={(e) => setNewMedStatus(e.target.value)} style={{ padding: '8px', border: '1px solid #cbd5e1', borderRadius: '8px' }}>
                  <option value="in_stock">In Stock</option>
                  <option value="low">Low</option>
                  <option value="out_of_stock">Out</option>
                </select>
                <input type="number" min="0" placeholder="Qty" value={newMedQty} onChange={(e) => setNewMedQty(e.target.value)} style={{ padding: '8px', border: '1px solid #cbd5e1', borderRadius: '8px' }} />
                <input type="number" min="0" step="0.5" placeholder="Price" value={newMedPrice} onChange={(e) => setNewMedPrice(e.target.value)} style={{ padding: '8px', border: '1px solid #cbd5e1', borderRadius: '8px' }} />
              </div>
              <button type="submit" disabled={savingMed} className="btn-primary" style={{ borderRadius: '10px' }}>
                {savingMed ? 'Saving...' : 'Save Medicine'}
              </button>
            </form>
          </div>
        </div>
      )}

      {showExcelModal && activeFacility && (
        <ExcelUploadModal
          facilityId={activeFacility.id}
          onClose={() => setShowExcelModal(false)}
          onSuccess={() => refreshAllData(activeFacility.id)}
        />
      )}
    </div>
  );
}
