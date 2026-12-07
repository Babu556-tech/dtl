export type LanguageCode = 'en' | 'kn' | 'hi';

export type FreshnessState = 'fresh' | 'aging' | 'stale' | 'unknown';
export type StockStatusLabel = 'in_stock' | 'low_stock' | 'out_of_stock' | 'check_by_phone' | 'no_information';
export type ReservationStatus = 'pending' | 'confirmed' | 'rejected' | 'cancelled' | 'expired' | 'collected';

export interface ReliabilitySummary {
  tier: 'insufficient' | 'limited' | 'established';
  sample_count: number;
  feedback_count: number;
  report_count?: number;
  open_reports_count?: number;
  rate_percent: number | null;
  label: string;
}

export interface MedicineInfo {
  id: string;
  brand_name: string;
  generic_name: string;
  composition: string;
  strength: string;
  form: string;
  category?: string;
  pack_size: string;
  price: number | null;
  price_per_unit: number | null;
  requires_prescription: boolean;
  manufacturer: string;
  manufacturer_verified: boolean;
  source_reference?: string;
  price_basis?: string;
  is_generic: boolean;
}

export interface FacilityAvailabilityRow {
  facility_id: string;
  facility: {
    id: string;
    name: string;
    type: string;
    address: string;
    locality?: string;
    phone: string;
    latitude: number;
    longitude: number;
    today_hours: string;
    reliability: ReliabilitySummary;
  };
  inventory_id: string | null;
  inventory_status?: string;
  stock_status: StockStatusLabel;
  availability_state: string;
  availability_reason?: string;
  quantity: number | null;
  reserved_quantity: number;
  available_quantity: number;
  freshness: FreshnessState;
  freshness_label: string;
  last_verified_at: string | null;
  age_hours: number | null;
  is_open: boolean;
  closing_at: string | null;
  today_hours: string;
  unit_price: number | null;
  price_per_unit: number | null;
  distance_km: number | null;
  can_reserve: boolean;
}

export interface ReservationRecord {
  id: string;
  code: string;
  pickup_code: string;
  facility_id: string;
  facility_name: string;
  facility_address: string;
  facility_phone: string;
  today_hours?: string | null;
  closing_at?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  medicine_id: string;
  medicine_name: string;
  brand_name: string;
  generic_name: string;
  composition: string;
  strength: string;
  form: string;
  pack_size: string;
  requires_prescription: boolean;
  price: number | null;
  quantity: number;
  status: ReservationStatus;
  reject_reason?: string | null;
  hold_expires_at: string;
  expires_at: string;
  created_at: string;
  access_secret?: string;
  secret_link?: string;
  alternatives?: Array<any>;
}

export interface LocalReservationRef {
  id: string;
  secret: string;
  code: string;
  medicineId: string;
  medicineName: string;
  facilityName: string;
  quantity: number;
  expiresAt: string;
  savedAt: string;
}

