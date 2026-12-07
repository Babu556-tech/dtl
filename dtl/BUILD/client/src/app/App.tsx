import React, { useState, Suspense, lazy } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import AppShell from '../components/AppShell';
import NotFoundPage from '../components/NotFoundPage';
import HomePage from '../features/patient/HomePage';
import MedicineDetailPage from '../features/patient/MedicineDetailPage';
import PharmaciesPage from '../features/patient/PharmaciesPage';
import ReservationsListPage from '../features/patient/ReservationsListPage';
import ReservationDetailPage from '../features/patient/ReservationDetailPage';
import MorePage from '../features/patient/MorePage';
import PrivacyPage from '../features/patient/PrivacyPage';
import AboutPage from '../features/patient/AboutPage';
import { useLanguage } from '../hooks/useLanguage';
import { useLocationPreference } from '../hooks/useLocationPreference';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { apiClient } from '../services/api';

const FacilityView = lazy(() => import('../features/pharmacy/FacilityView'));
const AdminView = lazy(() => import('../features/admin/AdminView'));
const ServicesPage = lazy(() => import('../features/services/ServicesPage'));
const ServiceDetailPage = lazy(() => import('../features/services/ServiceDetailPage'));

export default function App() {
  const navigate = useNavigate();
  const { lang, setLang, t } = useLanguage();
  const { location, locating, locationError, applyPincodeOrArea, setManualCoordinates, detectGps } = useLocationPreference();
  const online = useOnlineStatus();
  const [user, setUser] = useState<any>(() => apiClient.getUser());

  const { data: metaData } = useQuery({
    queryKey: ['meta'],
    queryFn: () => apiClient.getMeta(),
    staleTime: 60_000,
  });
  const demoMode = Boolean(metaData?.demo_mode);

  const handleLogout = async () => {
    await apiClient.logout();
    setUser(null);
    navigate('/');
  };

  const withShell = (node: React.ReactNode) => (
    <AppShell lang={lang} onChangeLang={setLang} online={online} t={t}>
      {node}
    </AppShell>
  );

  return (
    <Routes>
      <Route
        path="/"
        element={withShell(
          <HomePage
            t={t}
            lang={lang}
            location={location}
            locating={locating}
            locationError={locationError}
            onApplyPincode={applyPincodeOrArea}
            onSelectCoordinates={setManualCoordinates}
            onDetectGps={detectGps}
          />
        )}
      />
      <Route
        path="/search"
        element={withShell(
          <HomePage
            t={t}
            lang={lang}
            location={location}
            locating={locating}
            locationError={locationError}
            onApplyPincode={applyPincodeOrArea}
            onSelectCoordinates={setManualCoordinates}
            onDetectGps={detectGps}
          />
        )}
      />
      <Route
        path="/medicine/:id"
        element={withShell(<MedicineDetailPage t={t} location={location} />)}
      />
      <Route
        path="/pharmacies"
        element={withShell(<PharmaciesPage t={t} location={location} />)}
      />
      <Route
        path="/services"
        element={withShell(
          <Suspense fallback={<div style={{ padding: '32px', textAlign: 'center', color: '#475569' }}>Loading Diagnostic Services...</div>}>
            <ServicesPage t={t} />
          </Suspense>
        )}
      />
      <Route
        path="/services/:id"
        element={withShell(
          <Suspense fallback={<div style={{ padding: '32px', textAlign: 'center', color: '#475569' }}>Loading Service Details...</div>}>
            <ServiceDetailPage t={t} lang={lang} location={location} />
          </Suspense>
        )}
      />
      <Route
        path="/reservations"
        element={withShell(<ReservationsListPage t={t} />)}
      />
      <Route
        path="/r/:id"
        element={withShell(<ReservationDetailPage t={t} location={location} />)}
      />
      <Route
        path="/reservations/:id"
        element={withShell(<ReservationDetailPage t={t} location={location} />)}
      />
      <Route
        path="/more"
        element={withShell(<MorePage lang={lang} onChangeLang={setLang} t={t} />)}
      />
      <Route path="/privacy" element={withShell(<PrivacyPage />)} />
      <Route path="/about" element={withShell(<AboutPage />)} />

      {/* Dedicated Pharmacy Staff Portal (/staff; keep /pharmacy redirect for compatibility) */}
      <Route
        path="/staff/*"
        element={
          <Suspense fallback={<div style={{ padding: '48px', textAlign: 'center', color: '#475569' }}>Loading Pharmacy Staff Portal...</div>}>
            <FacilityView
              t={t}
              user={user}
              demoMode={demoMode}
              onUserLogin={(loggedInUser: any) => setUser(loggedInUser)}
              onLogout={handleLogout}
            />
          </Suspense>
        }
      />
      <Route
        path="/hospital/*"
        element={
          <Suspense fallback={<div style={{ padding: '48px', textAlign: 'center', color: '#475569' }}>Loading Hospital Portal...</div>}>
            <FacilityView
              t={t}
              user={user}
              demoMode={demoMode}
              initialPortalMode="hospital"
              onUserLogin={(loggedInUser: any) => setUser(loggedInUser)}
              onLogout={handleLogout}
            />
          </Suspense>
        }
      />
      <Route path="/pharmacy" element={<Navigate to="/staff" replace />} />

      {/* Unlisted Administrator Portal (/admin) */}
      <Route
        path="/admin/*"
        element={
          <Suspense fallback={<div style={{ padding: '48px', textAlign: 'center', color: '#475569' }}>Loading Admin Portal...</div>}>
            <AdminView
              user={user}
              demoMode={demoMode}
              onUserLogin={(loggedInAdmin: any) => setUser(loggedInAdmin)}
              onLogout={handleLogout}
            />
          </Suspense>
        }
      />

      <Route path="*" element={withShell(<NotFoundPage t={t} />)} />
    </Routes>
  );
}

