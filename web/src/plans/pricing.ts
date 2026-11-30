import { Period, Plan, SedeTier } from './types';

const ARS = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });

/** "$ 90.000" (separador de miles con punto, como en la landing). */
export function formatARS(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new RangeError(`Monto inválido: ${amount}`);
  }
  return `$ ${ARS.format(Math.round(amount))}`;
}

/** Precio que se muestra en la card. Observado: anual = 12 x mensual (sin descuento). */
export function priceFor(plan: Plan, period: Period): number {
  if (plan.monthlyPrice <= 0) throw new RangeError(`Precio mensual inválido para ${plan.id}`);
  return period === 'anual' ? plan.monthlyPrice * 12 : plan.monthlyPrice;
}

export function unitFor(period: Period): '/mes' | '/año' {
  return period === 'anual' ? '/año' : '/mes';
}

export interface Usage {
  /** cantidad de accesos del mes por tipo de sede */
  accesses: Partial<Record<SedeTier, number>>;
}

export interface FlexMonthlyCharge {
  base: number;
  usage: number;
  total: number;
  capped: boolean;
}

/**
 * Regla del Plan Flex (texto de la landing):
 *  - Mensual: "La tarifa base + los usos no superarán el valor vigente del Plan Total mensual."
 *  - Anual:   "Tendrás un tope de pago de usos mensuales. Una vez superado el tope, se te
 *              bonificarán el resto de los usos."
 * Supuesto: en anual la base ya se pagó por adelantado (base mensual = 0) y el tope de usos
 * es el mismo que en mensual (Total mensual - Flex mensual).
 */
export function flexMonthlyCharge(
  flex: Plan,
  total: Plan,
  usage: Usage,
  period: Period,
): FlexMonthlyCharge {
  if (flex.id !== 'flex' || !flex.accessFees) throw new Error('flexMonthlyCharge requiere el Plan Flex');

  let rawUsage = 0;
  for (const [tier, count = 0] of Object.entries(usage.accesses) as [SedeTier, number][]) {
    if (!Number.isInteger(count) || count < 0) throw new RangeError(`Accesos inválidos en ${tier}`);
    if (flex.includedTiers.includes(tier)) continue; // sedes Flex: sin costo adicional
    rawUsage += (flex.accessFees[tier] ?? 0) * count;
  }

  const usageCap = total.monthlyPrice - flex.monthlyPrice;
  const usageCharged = Math.min(rawUsage, usageCap);
  const base = period === 'mensual' ? flex.monthlyPrice : 0;

  return { base, usage: usageCharged, total: base + usageCharged, capped: rawUsage > usageCap };
}
