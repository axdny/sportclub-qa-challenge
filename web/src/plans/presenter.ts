import { formatARS, priceFor, unitFor } from './pricing';
import { Period, Plan, PlanCardViewModel } from './types';

export const CHECKOUT_BASE_URL = 'https://checkout.sportclub.com.ar/paso2/';
const DISPLAY_ORDER: Plan['id'][] = ['plus', 'flex', 'total'];

/** Arma las cards tal como se ven en la landing para el período elegido en el toggle. */
export function buildPlanCards(plans: Plan[], period: Period): PlanCardViewModel[] {
  return [...plans]
    .sort((a, b) => DISPLAY_ORDER.indexOf(a.id) - DISPLAY_ORDER.indexOf(b.id))
    .map((plan) => ({
      id: plan.id,
      periodLabel: period === 'anual' ? 'ANUAL' : 'MENSUAL',
      title: plan.name,
      priceText: formatARS(priceFor(plan, period)),
      unit: unitFor(period),
      sedesText: `¡Accedé a +${plan.sedesCount.toLocaleString('es-AR')} sedes!`,
      checkoutUrl: CHECKOUT_BASE_URL + plan.checkoutSlug[period],
      ...(plan.isNew ? { badge: 'Nuevo' as const } : {}),
      // Observado: en anual, Plus y Total ofrecen pagar en 6 cuotas; Flex no.
      ...(period === 'anual' && plan.id !== 'flex'
        ? { installmentsNote: '¿Querés pagar tu plan en 6 cuotas fijas?' }
        : {}),
    }));
}
