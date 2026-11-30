import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_MESSAGE, ERROR_MESSAGE, LocationProvider, SedesApi, SedesScreen } from '../../src/sedes/sedesScreen';
import { PARQUE_RIVADAVIA, SEDES } from '../../src/sedes/fixtures';

/**
 * Integración: SedesScreen + filterSedes + distanceKm + formatDistance + hasActiveFilters.
 * Componentes REALES: la pantalla y toda la lógica de filtros, distancia y orden.
 * Dependencias SIMULADAS: SedesApi (backend) y LocationProvider (GPS/permisos del SO),
 * porque son los bordes que no controlamos en un test automatizado.
 */
describe('Pantalla Sedes - no socio (integración)', () => {
  let api: { fetchSedes: ReturnType<typeof vi.fn> };
  let location: { permission: ReturnType<typeof vi.fn>; currentPosition: ReturnType<typeof vi.fn> };
  let screen: SedesScreen;

  beforeEach(() => {
    api = { fetchSedes: vi.fn().mockResolvedValue(SEDES) };
    location = {
      permission: vi.fn().mockResolvedValue('granted'),
      currentPosition: vi.fn().mockResolvedValue(PARQUE_RIVADAVIA),
    };
    screen = new SedesScreen(api as SedesApi, location as LocationProvider);
  });

  it('con ubicación: lista ordenada por cercanía con distancia formateada', async () => {
    const state = await screen.load();

    expect(state.kind).toBe('results');
    if (state.kind !== 'results') return;
    expect(state.sortedBy).toBe('distance');
    expect(state.items[0]).toMatchObject({ id: 'nm-rollers', distanceText: '0.1 km' });
    const km = state.items.map((i) => parseFloat(i.distanceText!));
    expect(km).toEqual([...km].sort((a, b) => a - b));
  });

  it('buscar "Palermo" devuelve solo sedes de Palermo, la más cercana primero', async () => {
    const state = await screen.load({ text: 'Palermo' });

    if (state.kind !== 'results') throw new Error(`estado inesperado: ${state.kind}`);
    expect(state.items.map((i) => i.id)).toEqual(['clinch-house', 'palermo']);
    expect(state.items.map((i) => i.distanceText)).toEqual(['3.0 km', '3.5 km']);
  });

  it('Plan Plus + provincia GBA Norte no muestra sedes de CABA (caso BUG-MOB-01)', async () => {
    const state = await screen.load({ tiers: ['plus'], province: 'GBA Norte' });

    if (state.kind !== 'results') throw new Error(`estado inesperado: ${state.kind}`);
    expect(state.items.map((i) => i.id)).toEqual(['vicente-lopez']);
  });

  it('sin resultados: estado vacío con mensaje y opción "Limpiar filtros"', async () => {
    const state = await screen.load({ text: 'Zzzxxyyy' });

    expect(state).toEqual({ kind: 'empty', message: EMPTY_MESSAGE, canClearFilters: true });
    expect(location.permission).not.toHaveBeenCalled(); // no pide ubicación si no hay nada que ordenar
  });

  it('permiso de ubicación denegado: ordena por nombre y no muestra distancia', async () => {
    location.permission.mockResolvedValue('denied');

    const state = await screen.load();

    if (state.kind !== 'results') throw new Error(`estado inesperado: ${state.kind}`);
    expect(state.sortedBy).toBe('name');
    expect(state.items.every((i) => i.distanceText === undefined)).toBe(true);
    expect(location.currentPosition).not.toHaveBeenCalled();
  });

  it('GPS sin señal con permiso concedido: se degrada a orden por nombre sin romper', async () => {
    location.currentPosition.mockRejectedValue(new Error('timeout'));

    const state = await screen.load();

    expect(state).toMatchObject({ kind: 'results', sortedBy: 'name' });
  });

  it('sin conexión (API falla): estado de error con reintento', async () => {
    api.fetchSedes.mockRejectedValue(new Error('Network request failed'));

    expect(await screen.load()).toEqual({ kind: 'error', message: ERROR_MESSAGE, canRetry: true });
  });
});
