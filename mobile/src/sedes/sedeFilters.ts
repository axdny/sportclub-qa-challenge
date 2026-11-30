import { GeoPoint, Sede, SedeFilters, Session } from './types';

/** Minúsculas y sin acentos: "HÍPICO" -> "hipico". */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

/** Coincide si el texto aparece en nombre, barrio o dirección (comportamiento observado). */
export function matchesText(sede: Sede, text?: string): boolean {
  const q = normalize(text ?? '');
  if (!q) return true;
  return [sede.name, sede.neighborhood, sede.address].some((field) => normalize(field).includes(q));
}

/**
 * Todos los filtros se combinan con AND. Dentro de "Plan" (chips) se combinan con OR.
 * Regla esperada: si hay provincia elegida, NUNCA se muestran sedes de otra provincia
 * (en la app real esto falla: ver BUG-MOB-01).
 */
export function filterSedes(sedes: Sede[], filters: SedeFilters): Sede[] {
  return sedes.filter(
    (s) =>
      matchesText(s, filters.text) &&
      (!filters.tiers?.length || filters.tiers.includes(s.tier)) &&
      (!filters.province || s.province === filters.province) &&
      (!filters.activity || s.activities.includes(filters.activity)) &&
      (!filters.service || s.services.includes(filters.service)),
  );
}

export function hasActiveFilters(filters: SedeFilters): boolean {
  return Boolean(
    normalize(filters.text ?? '') ||
      filters.tiers?.length ||
      filters.province ||
      filters.activity ||
      filters.service,
  );
}

const EARTH_RADIUS_KM = 6371;
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Distancia en km (Haversine). */
export function distanceKm(a: GeoPoint, b: GeoPoint): number {
  for (const p of [a, b]) {
    if (Math.abs(p.lat) > 90 || Math.abs(p.lng) > 180) throw new RangeError('Coordenadas inválidas');
  }
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

/** Formato observado en las cards: "0.3 km", "7.0 km" (un decimal, punto). */
export function formatDistance(km: number): string {
  if (!Number.isFinite(km) || km < 0) throw new RangeError(`Distancia inválida: ${km}`);
  return `${km.toFixed(1)} km`;
}

/** Botón QR central: solo socios. Observado: modal "Para escanear el QR debes ser socio". */
export function qrAccess(session: Session): { allowed: true } | { allowed: false; message: string } {
  return session.isMember
    ? { allowed: true }
    : { allowed: false, message: 'Para escanear el QR debes ser socio' };
}
