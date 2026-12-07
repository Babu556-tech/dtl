import { useState, useCallback } from 'react';
import type { LocalReservationRef } from '../types/domain';

const STORAGE_KEY = 'swasthya_reservations_v2';
const LEGACY_KEYS = ['aushadhi_my_holds', 'swasthya_holds'];

export function readStoredReservations(): LocalReservationRef[] {
  const combined: LocalReservationRef[] = [];
  const seen = new Set<string>();

  const pushRef = (item: any) => {
    if (!item?.id || seen.has(item.id)) return;
    seen.add(item.id);
    combined.push({
      id: String(item.id),
      secret: String(item.secret || item.access_secret || ''),
      code: String(item.code || item.pickup_code || ''),
      medicineId: String(item.medicineId || item.medicine_id || ''),
      medicineName: String(item.medicineName || item.medicine_name || item.brand_name || 'Medicine'),
      facilityName: String(item.facilityName || item.facility_name || 'Pharmacy'),
      quantity: Number(item.quantity || 1),
      expiresAt: String(item.expiresAt || item.hold_expires_at || item.expires_at || ''),
      savedAt: String(item.savedAt || new Date().toISOString())
    });
  };

  try {
    const primary = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (Array.isArray(primary)) primary.forEach(pushRef);
    for (const k of LEGACY_KEYS) {
      const legacy = JSON.parse(localStorage.getItem(k) || '[]');
      if (Array.isArray(legacy)) legacy.forEach(pushRef);
    }
  } catch {}
  return combined;
}

export function saveLocalReservation(entry: LocalReservationRef): LocalReservationRef[] {
  const prev = readStoredReservations().filter(r => r.id !== entry.id);
  const next = [entry, ...prev].slice(0, 20);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function useLocalReservations() {
  const [items, setItems] = useState<LocalReservationRef[]>(() => readStoredReservations());

  const save = useCallback((entry: LocalReservationRef) => {
    setItems(saveLocalReservation(entry));
  }, []);

  const remove = useCallback((id: string) => {
    const next = readStoredReservations().filter(r => r.id !== id);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
    setItems(next);
  }, []);

  const clearAll = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
      for (const k of LEGACY_KEYS) localStorage.removeItem(k);
    } catch {}
    setItems([]);
  }, []);

  return { items, save, remove, clearAll };
}

