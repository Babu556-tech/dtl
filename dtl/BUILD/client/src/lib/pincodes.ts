export interface AreaOption {
  pincode: string;
  latitude: number;
  longitude: number;
  label: string;
}

export const BENGALURU_AREAS: Record<string, AreaOption> = {
  '560011': { pincode: '560011', latitude: 12.9298, longitude: 77.5838, label: 'Jayanagar (560011)' },
  '560024': { pincode: '560024', latitude: 13.0358, longitude: 77.5970, label: 'Hebbal (560024)' },
  '560038': { pincode: '560038', latitude: 12.9784, longitude: 77.6408, label: 'Indiranagar (560038)' },
  '560001': { pincode: '560001', latitude: 12.9857, longitude: 77.6057, label: 'Shivajinagar (560001)' },
  '560029': { pincode: '560029', latitude: 12.9165, longitude: 77.6101, label: 'BTM Layout (560029)' },
  '560003': { pincode: '560003', latitude: 12.9982, longitude: 77.5714, label: 'Malleshwaram (560003)' },
  '560059': { pincode: '560059', latitude: 12.9495, longitude: 77.5171, label: 'RVCE / Mysore Rd (560059)' }
};

export const MEDICINE_CATEGORIES = [
  { key: 'fever_pain', query: 'paracetamol', en: 'Fever and pain relief', kn: 'ಜ್ವರ ಮತ್ತು ನೋವು ನಿವಾರಕ', hi: 'बुखार और दर्द राहत' },
  { key: 'diabetes', query: 'metformin', en: 'Diabetes', kn: 'ಮಧುಮೇಹ (ಸಕ್ಕರೆ ಕಾಯಿಲೆ)', hi: 'मधुमेह (शुगर)' },
  { key: 'blood_pressure', query: 'amlodipine', en: 'Blood pressure', kn: 'ರಕ್ತದೊತ್ತಡ (BP)', hi: 'ब्लड प्रेशर (BP)' },
  { key: 'allergy', query: 'cetirizine', en: 'Allergy', kn: 'ಅಲರ್ಜಿ', hi: 'एलर्जी' },
  { key: 'antibiotics', query: 'azithromycin', en: 'Antibiotics', kn: 'ಆಂಟಿಬಯಾಟಿಕ್‌ಗಳು', hi: 'एंटीबायोटिक्स' },
  { key: 'ors_hydration', query: 'ors', en: 'ORS and hydration', kn: 'ಒಆರ್‌ಎಸ್ ಮತ್ತು ಜಲಸಂಚಯನ', hi: 'ओआरएस और हाइड्रेशन' }
];

