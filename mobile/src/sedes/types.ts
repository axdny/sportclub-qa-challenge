/**
 * Representación simplificada de la pantalla "Sedes" de la app (flujo no socio).
 * NO es el código real: se modela a partir del comportamiento observado en iOS
 * (mapa + listado, buscador, filtros Plan/Provincia/Actividades/Servicios, distancia,
 * estado vacío "No encontramos sedes..." y bloqueo del QR para no socios).
 */
export type PlanTier = 'flex' | 'plus' | 'total' | 'elite';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface Sede {
  id: string;
  name: string;
  tier: PlanTier; // ícono de color en la card
  province: string; // "CABA", "GBA Norte", ...
  neighborhood: string;
  address: string;
  location: GeoPoint;
  activities: string[];
  services: string[];
}

export interface SedeFilters {
  text?: string;
  tiers?: PlanTier[];
  province?: string;
  activity?: string;
  service?: string;
}

export interface SedeListItem {
  id: string;
  name: string;
  address: string;
  tier: PlanTier;
  distanceText?: string; // "0.3 km" (solo con ubicación)
}

export type SedesScreenState =
  | { kind: 'results'; items: SedeListItem[]; sortedBy: 'distance' | 'name' }
  | { kind: 'empty'; message: string; canClearFilters: boolean }
  | { kind: 'error'; message: string; canRetry: true };

export type LocationPermission = 'granted' | 'denied' | 'undetermined';

export interface Session {
  isMember: boolean;
}
