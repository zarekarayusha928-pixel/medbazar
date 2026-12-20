import { Branch } from '@/types';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface MapPharmacyItem {
  branch: Branch;
  name: string;
  address: string;
  city: string;
  isOpen: boolean;
  supportsDelivery: boolean;
  distanceKm: number;
  distanceIsEstimated: boolean;
  etaMinutes: number;
  /** Normalised 0–100 coordinates on the stylised SVG map */
  mapX: number;
  mapY: number;
  inStockMedicines: string[];
  matchedMedicines: string[];
}

export const DEFAULT_USER_LOCATION: GeoPoint & { label: string } = {
  lat: 18.5204,
  lng: 73.8567,
  label: 'Pune',
};

/**
 * Haversine great-circle distance in km between two lat/lng points.
 */
export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Transparent delivery ETA estimate based on distance.
 */
export function estimateEtaMinutes(distanceKm: number): number {
  const clamped = Math.max(0.5, Math.min(distanceKm, 25));
  return Math.round((15 + clamped * 6) / 5) * 5;
}

function parseTimeToMinutes(raw: string): number | null {
  const m = raw.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return null;
  let hh = parseInt(m[1], 10);
  const mm = parseInt(m[2], 10);
  const period = m[3].toUpperCase();
  if (period === 'PM' && hh !== 12) hh += 12;
  if (period === 'AM' && hh === 12) hh = 0;
  return hh * 60 + mm;
}

/**
 * Parses operating hours such as "24 Hours Open" or "08:00 AM - 11:00 PM".
 * Falls back safely to branch.status === 'ACTIVE' when unparseable.
 */
export function isBranchOpenNow(
  operatingHours?: string,
  status?: 'ACTIVE' | 'INACTIVE',
  now: Date = new Date()
): boolean {
  if (status === 'INACTIVE') return false;
  if (!operatingHours || !operatingHours.trim()) return status === 'ACTIVE';

  const normalized = operatingHours.toLowerCase();
  if (normalized.includes('24') && normalized.includes('hour')) return true;

  const parts = operatingHours.split('-').map((s) => s.trim());
  if (parts.length !== 2) return status === 'ACTIVE';

  const start = parseTimeToMinutes(parts[0]);
  const end = parseTimeToMinutes(parts[1]);
  if (start === null || end === null) return status === 'ACTIVE';

  const current = now.getHours() * 60 + now.getMinutes();
  if (start <= end) {
    return current >= start && current <= end;
  }
  return current >= start || current <= end;
}

/**
 * Deterministic fallback coordinates spread across the visible right-hand area of the map
 * when a branch lacks real lat/lng (e.g., from a backend record without coordinates).
 */
const FALLBACK_SLOTS: Array<{ x: number; y: number; distKm: number }> = [
  { x: 48, y: 26, distKm: 1.4 },
  { x: 80, y: 26, distKm: 2.1 },
  { x: 58, y: 50, distKm: 2.8 },
  { x: 76, y: 46, distKm: 3.4 },
  { x: 52, y: 44, distKm: 4.1 },
  { x: 86, y: 38, distKm: 4.9 },
];

export function shortBranchName(branch: Branch): string {
  const parts = branch.name.split('-');
  if (parts.length > 1) return parts[0].trim();
  return branch.name;
}

/**
 * Normalises real branch coordinates into SVG map positions (keeping pins clear of
 * the left overlay card on desktop and the bottom-right selected card).
 */
export function projectBranchesToMap(
  branches: Branch[],
  userLocation: GeoPoint
): Array<{
  branch: Branch;
  mapX: number;
  mapY: number;
  distanceKm: number;
  distanceIsEstimated: boolean;
}> {
  const withCoords = branches.filter(
    (b) => typeof b.latitude === 'number' && typeof b.longitude === 'number'
  );

  // User sits at (64, 34) on desktop map
  let minLat = userLocation.lat - 0.04;
  let maxLat = userLocation.lat + 0.04;
  let minLng = userLocation.lng - 0.05;
  let maxLng = userLocation.lng + 0.05;

  if (withCoords.length > 0) {
    const lats = withCoords.map((b) => b.latitude!);
    const lngs = withCoords.map((b) => b.longitude!);
    minLat = Math.min(minLat, ...lats);
    maxLat = Math.max(maxLat, ...lats);
    minLng = Math.min(minLng, ...lngs);
    maxLng = Math.max(maxLng, ...lngs);
  }

  const latSpan = Math.max(0.02, maxLat - minLat);
  const lngSpan = Math.max(0.02, maxLng - minLng);

  return branches.map((branch, idx) => {
    const hasCoords =
      typeof branch.latitude === 'number' && typeof branch.longitude === 'number';

    if (hasCoords) {
      const distRaw = haversineKm(userLocation, {
        lat: branch.latitude!,
        lng: branch.longitude!,
      });
      // Map nicely into x: [45, 86], y: [18, 56] so pins stay readable around user & above card
      const normX = (branch.longitude! - minLng) / lngSpan;
      const normY = 1 - (branch.latitude! - minLat) / latSpan;
      const mapX = Math.round(Math.min(86, Math.max(45, 45 + normX * 41)));
      const mapY = Math.round(Math.min(56, Math.max(18, 18 + normY * 38)));

      // Cap huge inter-city display distances only visually while preserving real rounded value
      return {
        branch,
        mapX,
        mapY,
        distanceKm: Number(distRaw.toFixed(1)),
        distanceIsEstimated: true,
      };
    }

    const slot = FALLBACK_SLOTS[idx % FALLBACK_SLOTS.length];
    return {
      branch,
      mapX: slot.x,
      mapY: slot.y,
      distanceKm: slot.distKm,
      distanceIsEstimated: true,
    };
  });
}

export function formatDistance(km: number, estimated = true): string {
  const formatted = km >= 10 ? `${Math.round(km)} km` : `${km.toFixed(1)} km`;
  return estimated ? `~${formatted}` : formatted;
}
