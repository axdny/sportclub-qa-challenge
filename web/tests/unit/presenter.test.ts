import { describe, expect, it } from 'vitest';
import { buildPlanCards, CHECKOUT_BASE_URL } from '../../src/plans/presenter';
import { PLANS } from '../../src/plans/catalog';
import { toPlan } from '../../src/plans/planService';

describe('buildPlanCards', () => {
  it('ordena las cards como en la landing: Plus, Flex, Total', () => {
    const shuffled = [PLANS[2], PLANS[0], PLANS[1]];
    expect(buildPlanCards(shuffled, 'mensual').map((c) => c.id)).toEqual(['plus', 'flex', 'total']);
  });

  it('arma la card mensual del Plan Plus', () => {
    const [plusCard] = buildPlanCards(PLANS, 'mensual');
    expect(plusCard).toEqual({
      id: 'plus',
      periodLabel: 'MENSUAL',
      title: 'PLAN PLUS',
      priceText: '$ 90.000',
      unit: '/mes',
      sedesText: '¡Accedé a +950 sedes!',
      checkoutUrl: `${CHECKOUT_BASE_URL}promocion-plan-plus-mensual-ecommerce`,
    });
  });

  it('en anual cambia etiqueta, precio, unidad y slug de checkout', () => {
    const totalCard = buildPlanCards(PLANS, 'anual')[2];
    expect(totalCard.periodLabel).toBe('ANUAL');
    expect(totalCard.priceText).toBe('$ 1.260.000');
    expect(totalCard.unit).toBe('/año');
    expect(totalCard.checkoutUrl).toMatch(/promocion-plan-total-anual-ecommerce-1-cuota$/);
    expect(totalCard.sedesText).toBe('¡Accedé a +1.100 sedes!');
  });

  it('solo Flex lleva el badge "Nuevo"', () => {
    const badges = buildPlanCards(PLANS, 'mensual').map((c) => c.badge);
    expect(badges).toEqual([undefined, 'Nuevo', undefined]);
  });

  it('la nota de 6 cuotas aparece solo en anual y no en Flex', () => {
    expect(buildPlanCards(PLANS, 'mensual').every((c) => !c.installmentsNote)).toBe(true);
    expect(buildPlanCards(PLANS, 'anual').map((c) => Boolean(c.installmentsNote))).toEqual([
      true,
      false,
      true,
    ]);
  });

  it('con lista vacía no rompe', () => {
    expect(buildPlanCards([], 'anual')).toEqual([]);
  });
});

describe('toPlan (mapeo DTO -> dominio)', () => {
  it('normaliza códigos y niveles a minúsculas', () => {
    const plan = toPlan({
      codigo: 'FLEX',
      nombre: 'Plan Flex',
      precioMensual: 57_000,
      cantidadSedes: 600,
      nivelesIncluidos: ['FLEX'],
      costoPorAcceso: { PLUS: 6_000, TOTAL: 8_000 },
      slugCheckout: { mensual: 'a', anual: 'b' },
      nuevo: true,
    });
    expect(plan).toMatchObject({
      id: 'flex',
      name: 'PLAN FLEX',
      includedTiers: ['flex'],
      accessFees: { plus: 6_000, total: 8_000 },
      isNew: true,
    });
  });

  it('rechaza un plan desconocido', () => {
    expect(() =>
      toPlan({
        codigo: 'GOLD',
        nombre: 'Gold',
        precioMensual: 1,
        cantidadSedes: 1,
        nivelesIncluidos: [],
        slugCheckout: { mensual: 'a', anual: 'b' },
      }),
    ).toThrow('Plan desconocido: GOLD');
  });
});
