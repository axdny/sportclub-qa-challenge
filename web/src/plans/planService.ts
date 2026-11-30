import { buildPlanCards } from './presenter';
import { Period, Plan, PlanCardViewModel } from './types';

/** DTO supuesto de la API de planes (la landing consulta .../niveles-de-acceso). */
export interface PlanDto {
  codigo: string; // "PLUS" | "FLEX" | "TOTAL"
  nombre: string;
  precioMensual: number;
  cantidadSedes: number;
  nivelesIncluidos: string[];
  costoPorAcceso?: Record<string, number>;
  slugCheckout: { mensual: string; anual: string };
  nuevo?: boolean;
}

export interface HttpClient {
  getJson<T>(url: string): Promise<{ status: number; body: T }>;
}

export class PlanRepository {
  constructor(
    private readonly http: HttpClient,
    private readonly baseUrl = 'https://api-buenclub-planes.prod.sportclub.com.ar',
  ) {}

  async fetchPlans(): Promise<Plan[]> {
    const { status, body } = await this.http.getJson<PlanDto[]>(`${this.baseUrl}/niveles-de-acceso`);
    if (status !== 200) throw new Error(`Error al obtener planes: HTTP ${status}`);
    return body.map(toPlan);
  }
}

export function toPlan(dto: PlanDto): Plan {
  const id = dto.codigo.toLowerCase();
  if (id !== 'plus' && id !== 'flex' && id !== 'total') throw new Error(`Plan desconocido: ${dto.codigo}`);
  return {
    id,
    name: dto.nombre.toUpperCase(),
    monthlyPrice: dto.precioMensual,
    sedesCount: dto.cantidadSedes,
    includedTiers: dto.nivelesIncluidos.map((n) => n.toLowerCase()) as Plan['includedTiers'],
    accessFees: dto.costoPorAcceso
      ? Object.fromEntries(Object.entries(dto.costoPorAcceso).map(([k, v]) => [k.toLowerCase(), v]))
      : undefined,
    checkoutSlug: dto.slugCheckout,
    isNew: dto.nuevo ?? false,
  };
}

/**
 * Orquesta repositorio + presenter. Si la API falla, la sección no se rompe:
 * devuelve las cards de respaldo (supuesto de diseño, comportamiento esperado de una landing).
 */
export class PlanSectionService {
  private cache?: Plan[];

  constructor(
    private readonly repository: PlanRepository,
    private readonly fallbackPlans: Plan[] = [],
  ) {}

  async cardsFor(period: Period): Promise<{ cards: PlanCardViewModel[]; source: 'api' | 'fallback' }> {
    try {
      this.cache ??= await this.repository.fetchPlans();
      return { cards: buildPlanCards(this.cache, period), source: 'api' };
    } catch {
      return { cards: buildPlanCards(this.fallbackPlans, period), source: 'fallback' };
    }
  }
}
