/**
 * Representación simplificada de la sección "ELEGÍ TU PLAN" de la landing.
 * NO es el código real de SportClub: se modela a partir del comportamiento observable
 * (precios, toggle Mensual/Anual, reglas del Plan Flex y links de checkout).
 */
export type PlanId = 'plus' | 'flex' | 'total';
export type Period = 'mensual' | 'anual';
export type SedeTier = 'flex' | 'plus' | 'total';

export interface Plan {
  id: PlanId;
  name: string; // "PLAN PLUS"
  monthlyPrice: number; // ARS
  sedesCount: number; // "+950"
  includedTiers: SedeTier[]; // sedes de acceso libre
  /** Costo por acceso a sedes no incluidas (solo Flex). */
  accessFees?: Partial<Record<SedeTier, number>>;
  checkoutSlug: Record<Period, string>;
  isNew?: boolean;
}

export interface PlanCardViewModel {
  id: PlanId;
  periodLabel: 'MENSUAL' | 'ANUAL';
  title: string;
  priceText: string; // "$ 1.080.000"
  unit: '/mes' | '/año';
  sedesText: string; // "¡Accedé a +950 sedes!"
  checkoutUrl: string;
  badge?: 'Nuevo';
  installmentsNote?: string;
}
