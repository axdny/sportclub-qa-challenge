import { Plan } from './types';

/** Datos observados en la landing el 30/11/2026 (fixture, no fuente de verdad). */
export const PLANS: Plan[] = [
  {
    id: 'plus',
    name: 'PLAN PLUS',
    monthlyPrice: 90_000,
    sedesCount: 950,
    includedTiers: ['flex', 'plus'],
    checkoutSlug: {
      mensual: 'promocion-plan-plus-mensual-ecommerce',
      anual: 'promocion-plan-plus-anual-ecommerce-1-cuota',
    },
  },
  {
    id: 'flex',
    name: 'PLAN FLEX',
    monthlyPrice: 57_000,
    sedesCount: 600,
    includedTiers: ['flex'],
    accessFees: { plus: 6_000, total: 8_000 },
    checkoutSlug: {
      mensual: 'promocion-flex-mensual-ecommerce',
      anual: 'promocion-flex-anual-ecommerce',
    },
    isNew: true,
  },
  {
    id: 'total',
    name: 'PLAN TOTAL',
    monthlyPrice: 105_000,
    sedesCount: 1_100,
    includedTiers: ['flex', 'plus', 'total'],
    checkoutSlug: {
      mensual: 'promocion-plan-total-mensual-ecommerce',
      anual: 'promocion-plan-total-anual-ecommerce-1-cuota',
    },
  },
];

export const planById = (id: Plan['id']) => {
  const plan = PLANS.find((p) => p.id === id);
  if (!plan) throw new Error(`Plan ${id} no existe`);
  return plan;
};
