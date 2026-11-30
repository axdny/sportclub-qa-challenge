import { distanceKm, filterSedes, formatDistance, hasActiveFilters } from './sedeFilters';
import { GeoPoint, LocationPermission, Sede, SedeFilters, SedesScreenState } from './types';

export const EMPTY_MESSAGE = 'No encontramos sedes que coincidan con tu búsqueda.';
export const ERROR_MESSAGE = 'No pudimos cargar las sedes. Revisá tu conexión e intentá de nuevo.';

/** Puerto hacia la API de sedes (en la app real, un endpoint remoto). */
export interface SedesApi {
  fetchSedes(): Promise<Sede[]>;
}

/** Puerto hacia el GPS / permisos del sistema operativo. */
export interface LocationProvider {
  permission(): Promise<LocationPermission>;
  currentPosition(): Promise<GeoPoint>;
}

/**
 * Lógica de la pantalla Sedes: combina API + ubicación + filtros y devuelve el estado a pintar.
 *  - Con ubicación: ordena por cercanía y muestra la distancia.
 *  - Sin permiso de ubicación: ordena por nombre y no muestra distancia (supuesto).
 *  - Sin resultados: estado vacío con "Limpiar filtros" (observado en la app).
 *  - Sin conexión: estado de error con reintento (supuesto, a validar).
 */
export class SedesScreen {
  constructor(
    private readonly api: SedesApi,
    private readonly location: LocationProvider,
  ) {}

  async load(filters: SedeFilters = {}): Promise<SedesScreenState> {
    let sedes: Sede[];
    try {
      sedes = await this.api.fetchSedes();
    } catch {
      return { kind: 'error', message: ERROR_MESSAGE, canRetry: true };
    }

    const filtered = filterSedes(sedes, filters);
    if (filtered.length === 0) {
      return { kind: 'empty', message: EMPTY_MESSAGE, canClearFilters: hasActiveFilters(filters) };
    }

    const origin = await this.userPosition();
    if (!origin) {
      const items = [...filtered]
        .sort((a, b) => a.name.localeCompare(b.name, 'es'))
        .map(({ id, name, address, tier }) => ({ id, name, address, tier }));
      return { kind: 'results', items, sortedBy: 'name' };
    }

    const items = filtered
      .map((s) => ({ sede: s, km: distanceKm(origin, s.location) }))
      .sort((a, b) => a.km - b.km)
      .map(({ sede, km }) => ({
        id: sede.id,
        name: sede.name,
        address: sede.address,
        tier: sede.tier,
        distanceText: formatDistance(km),
      }));
    return { kind: 'results', items, sortedBy: 'distance' };
  }

  private async userPosition(): Promise<GeoPoint | undefined> {
    if ((await this.location.permission()) !== 'granted') return undefined;
    try {
      return await this.location.currentPosition();
    } catch {
      return undefined; // GPS sin señal: se degrada a orden por nombre
    }
  }
}
