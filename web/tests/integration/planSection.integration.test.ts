import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpClient, PlanDto, PlanRepository, PlanSectionService } from '../../src/plans/planService';
import { PLANS } from '../../src/plans/catalog';

/**
 * Integración: PlanSectionService + PlanRepository + toPlan + buildPlanCards + pricing.
 * Componentes REALES: repositorio, mapeo, presenter, formateo y cálculo de precios.
 * Dependencia SIMULADA: solo el HttpClient (borde de red), con un DTO que imita la API
 * .../niveles-de-acceso que la landing consulta (forma supuesta: no es pública).
 */
const apiPlans: PlanDto[] = [
  {
    codigo: 'TOTAL',
    nombre: 'Plan Total',
    precioMensual: 105_000,
    cantidadSedes: 1_100,
    nivelesIncluidos: ['FLEX', 'PLUS', 'TOTAL'],
    slugCheckout: {
      mensual: 'promocion-plan-total-mensual-ecommerce',
      anual: 'promocion-plan-total-anual-ecommerce-1-cuota',
    },
  },
  {
    codigo: 'PLUS',
    nombre: 'Plan Plus',
    precioMensual: 90_000,
    cantidadSedes: 950,
    nivelesIncluidos: ['FLEX', 'PLUS'],
    slugCheckout: {
      mensual: 'promocion-plan-plus-mensual-ecommerce',
      anual: 'promocion-plan-plus-anual-ecommerce-1-cuota',
    },
  },
  {
    codigo: 'FLEX',
    nombre: 'Plan Flex',
    precioMensual: 57_000,
    cantidadSedes: 600,
    nivelesIncluidos: ['FLEX'],
    costoPorAcceso: { PLUS: 6_000, TOTAL: 8_000 },
    slugCheckout: { mensual: 'promocion-flex-mensual-ecommerce', anual: 'promocion-flex-anual-ecommerce' },
    nuevo: true,
  },
];

describe('Sección "Elegí tu plan" (integración)', () => {
  let getJson: ReturnType<typeof vi.fn>;
  let service: PlanSectionService;

  beforeEach(() => {
    getJson = vi.fn();
    const http: HttpClient = { getJson: getJson as HttpClient['getJson'] };
    service = new PlanSectionService(new PlanRepository(http), PLANS);
  });

  it('API -> dominio -> cards: el toggle Anual muestra los 3 planes como en la landing', async () => {
    getJson.mockResolvedValue({ status: 200, body: apiPlans });

    const { cards, source } = await service.cardsFor('anual');

    expect(source).toBe('api');
    expect(getJson).toHaveBeenCalledWith(
      'https://api-buenclub-planes.prod.sportclub.com.ar/niveles-de-acceso',
    );
    expect(cards.map((c) => [c.title, c.priceText, c.unit])).toEqual([
      ['PLAN PLUS', '$ 1.080.000', '/año'],
      ['PLAN FLEX', '$ 684.000', '/año'],
      ['PLAN TOTAL', '$ 1.260.000', '/año'],
    ]);
    expect(cards[1].badge).toBe('Nuevo');
    expect(cards.every((c) => c.checkoutUrl.startsWith('https://checkout.sportclub.com.ar/paso2/'))).toBe(
      true,
    );
  });

  it('cambiar Mensual <-> Anual reutiliza los planes ya cargados (una sola llamada a la API)', async () => {
    getJson.mockResolvedValue({ status: 200, body: apiPlans });

    const monthly = await service.cardsFor('mensual');
    const annual = await service.cardsFor('anual');
    const monthlyAgain = await service.cardsFor('mensual');

    expect(getJson).toHaveBeenCalledTimes(1);
    expect(monthly.cards[0].priceText).toBe('$ 90.000');
    expect(annual.cards[0].priceText).toBe('$ 1.080.000');
    expect(monthlyAgain.cards).toEqual(monthly.cards);
  });

  it('si la API responde error, la sección se muestra con los planes de respaldo', async () => {
    getJson.mockResolvedValue({ status: 503, body: { message: 'Service Unavailable' } });

    const { cards, source } = await service.cardsFor('mensual');

    expect(source).toBe('fallback');
    expect(cards.map((c) => c.id)).toEqual(['plus', 'flex', 'total']);
  });

  it('si la red falla (timeout), la sección no se rompe', async () => {
    getJson.mockRejectedValue(new Error('ETIMEDOUT'));

    await expect(service.cardsFor('anual')).resolves.toMatchObject({ source: 'fallback' });
  });

  it('un plan desconocido en la respuesta hace caer al respaldo en vez de mostrar datos parciales', async () => {
    getJson.mockResolvedValue({
      status: 200,
      body: [...apiPlans, { ...apiPlans[0], codigo: 'GOLD' }],
    });

    const { source } = await service.cardsFor('mensual');
    expect(source).toBe('fallback');
  });
});
