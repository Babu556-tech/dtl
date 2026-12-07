import { useState } from 'react';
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

  const detectGps = () => {
    if (!navigator.geolocation) {
      setLocationError('GPS is unavailable in this browser. Please enter a 6-digit PIN code.');
      return;
    }
    setLocating(true);
    setLocationError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        persist({
          lat: Number(pos.coords.latitude.toFixed(4)),
          lng: Number(pos.coords.longitude.toFixed(4)),
          label: 'Current GPS location',
          pincode: '',
          isDefault: false
        });
        setLocating(false);
      },
      () => {
        setLocating(false);
        setLocationError('Location permission denied. Enter a PIN code or browse all verified pharmacies.');
      },
      { timeout: 6000 }
    );
  };

  return { location, locating, locationError, applyPincodeOrArea, detectGps };
}

