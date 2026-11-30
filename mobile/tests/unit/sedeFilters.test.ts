import { describe, expect, it } from 'vitest';
import {
  distanceKm,
  filterSedes,
  formatDistance,
  hasActiveFilters,
  matchesText,
  normalize,
  qrAccess,
} from '../../src/sedes/sedeFilters';
import { PARQUE_RIVADAVIA, SEDES } from '../../src/sedes/fixtures';

const ids = (list: { id: string }[]) => list.map((s) => s.id);

describe('normalize', () => {
  it.each([
    ['HÍPICO', 'hipico'],
    ['  Palermo ', 'palermo'],
    ['Vicente López', 'vicente lopez'],
    ['Ñuñoa', 'nunoa'],
  ])('"%s" -> "%s"', (input, expected) => {
    expect(normalize(input)).toBe(expected);
  });
});

describe('matchesText', () => {
  const palermo = SEDES.find((s) => s.id === 'palermo')!;

  it('texto vacío o solo espacios coincide con todo', () => {
    expect(matchesText(palermo, '')).toBe(true);
    expect(matchesText(palermo, '   ')).toBe(true);
    expect(matchesText(palermo, undefined)).toBe(true);
  });

  it('busca en nombre, barrio y dirección sin importar mayúsculas ni acentos', () => {
    expect(matchesText(palermo, 'PALERMO')).toBe(true);
    expect(matchesText(palermo, 'cabrera')).toBe(true);
  });

  it('no coincide con texto inexistente', () => {
    expect(matchesText(palermo, 'Zzzxxyyy')).toBe(false);
  });
});

describe('filterSedes', () => {
  it('sin filtros devuelve todas', () => {
    expect(filterSedes(SEDES, {})).toHaveLength(SEDES.length);
  });

  it('los chips de plan se combinan con OR', () => {
    const result = filterSedes(SEDES, { tiers: ['flex', 'total'] });
    expect(result.every((s) => s.tier === 'flex' || s.tier === 'total')).toBe(true);
    expect(ids(result)).toEqual(['nm-rollers', 'clinch-house', 'san-isidro']);
  });

  it('plan + provincia se combinan con AND y nunca incluyen otra provincia', () => {
    // Caso del BUG-MOB-01: Plus + GBA Norte mostraba sedes de CABA (Mataderos, Villa Luro).
    const result = filterSedes(SEDES, { tiers: ['plus'], province: 'GBA Norte' });
    expect(ids(result)).toEqual(['vicente-lopez']);
    expect(result.some((s) => s.province === 'CABA')).toBe(false);
  });

  it('texto + actividad', () => {
    expect(ids(filterSedes(SEDES, { text: 'palermo', activity: 'Pilates' }))).toEqual(['palermo']);
  });

  it('filtro por servicio', () => {
    expect(ids(filterSedes(SEDES, { service: 'Pileta' }))).toEqual(['evolution-basualdo', 'vicente-lopez']);
  });

  it('combinación sin coincidencias devuelve lista vacía', () => {
    expect(filterSedes(SEDES, { province: 'GBA Norte', tiers: ['flex'] })).toEqual([]);
  });
});

describe('hasActiveFilters', () => {
  it('detecta filtros activos', () => {
    expect(hasActiveFilters({})).toBe(false);
    expect(hasActiveFilters({ text: '  ', tiers: [] })).toBe(false);
    expect(hasActiveFilters({ tiers: ['plus'] })).toBe(true);
    expect(hasActiveFilters({ text: 'x' })).toBe(true);
  });
});

describe('distanceKm y formatDistance', () => {
  it('distancia a sí mismo es 0', () => {
    expect(distanceKm(PARQUE_RIVADAVIA, PARQUE_RIVADAVIA)).toBe(0);
  });

  it('Parque Rivadavia -> SportClub Palermo ronda los 3,5 km', () => {
    const palermo = SEDES.find((s) => s.id === 'palermo')!;
    expect(distanceKm(PARQUE_RIVADAVIA, palermo.location)).toBeCloseTo(3.5, 0);
  });

  it('es simétrica', () => {
    const [a, b] = [SEDES[0].location, SEDES[5].location];
    expect(distanceKm(a, b)).toBeCloseTo(distanceKm(b, a), 10);
  });

  it('rechaza coordenadas fuera de rango', () => {
    expect(() => distanceKm({ lat: 91, lng: 0 }, PARQUE_RIVADAVIA)).toThrow(RangeError);
  });

  it.each([
    [0.25, '0.3 km'],
    [7, '7.0 km'],
    [0, '0.0 km'],
  ])('formatea %d como "%s" (como en las cards)', (km, text) => {
    expect(formatDistance(km)).toBe(text);
  });

  it('rechaza distancias negativas', () => {
    expect(() => formatDistance(-1)).toThrow(RangeError);
  });
});

describe('qrAccess', () => {
  it('un no socio no puede usar el QR y recibe el mensaje observado', () => {
    expect(qrAccess({ isMember: false })).toEqual({
      allowed: false,
      message: 'Para escanear el QR debes ser socio',
    });
  });

  it('un socio puede usar el QR', () => {
    expect(qrAccess({ isMember: true })).toEqual({ allowed: true });
  });
});
