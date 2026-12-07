import { apiClient } from '../services/api';

export function buildWhatsAppShareUrl(reservation: {
  id: string;
  code: string;
  medicine_name?: string;
  brand_name?: string;
  facility_name?: string;
  quantity?: number;
  hold_expires_at?: string;
}, secret: string): string {
  const shareLink = `${window.location.origin}/r/${encodeURIComponent(reservation.id)}${secret ? `#${secret}` : ''}`;
  const text = [
    `Swasthya Medicine Reservation`,
    `Medicine: ${reservation.brand_name || reservation.medicine_name || 'Medicine'} (${reservation.quantity || 1}x)`,
    `Pharmacy: ${reservation.facility_name || 'Pharmacy'}`,
    `Pickup Code: ${reservation.code}`,
    `Link: ${shareLink}`
  ].join('\n');
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function triggerIcsDownload(reservationId: string, secret: string): void {
  const url = apiClient.getReservationIcsUrl(reservationId, secret);
  const link = document.createElement('a');
  link.href = url;
  link.download = `swasthya-reservation-${reservationId}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

