/**
 * Prueba de carga controlada (load test moderado) sobre QuickPizza.
 *
 * Escenario de negocio: un usuario abre la home (frase del día + catálogo de nombres)
 * y pide una recomendación de pizza. Es el flujo principal del producto y el endpoint
 * POST /api/pizza es el único que hace "trabajo" del lado del servidor (arma la pizza
 * según restricciones), por eso es el más interesante para medir.
 *
 * Modelo de carga: closed model con ramping-vus.
 *   0 -> 5 VUs (30 s) -> 5 VUs sostenidos (1 min) -> 10 VUs (30 s) -> 10 VUs (1 min) -> 0 (30 s)
 *   Duración total ~3,5 min, pico 10 VUs con think time de 1-3 s => ~3-6 req/s.
 *   Es un entorno público compartido: no se busca el punto de ruptura.
 *
 * Ejecución:  k6 run perf/quickpizza.k6.js --summary-export=perf/results/summary.json
 */
import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'https://quickpizza.grafana.com';
// Token público de ejemplo documentado por Grafana para QuickPizza (no es un secreto).
const AUTH_TOKEN = __ENV.QP_TOKEN || 'abcdef0123456789';

const BASE_INGREDIENTS = 3;

const pizzaDuration =new Trend('pizza_recommendation_duration', true);
const validPizzas = new Rate('valid_pizza_rate');

export const options = {
  scenarios: {
    browse_and_recommend: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 5 },
        { duration: '1m', target: 5 },
        { duration: '30s', target: 10 },
        { duration: '1m', target: 10 },
        { duration: '30s', target: 0 },
      ],
      gracefulRampDown: '10s',
    },
  },
  thresholds: {
    // Disponibilidad: menos de 1% de errores HTTP.
    http_req_failed: ['rate<0.01'],
    // Latencia global de la experiencia.
    http_req_duration: ['p(95)<800', 'p(99)<1500'],
    // Endpoints de lectura (deberían ser rápidos).
    'http_req_duration{endpoint:quotes}': ['p(95)<500'],
    'http_req_duration{endpoint:names}': ['p(95)<500'],
    // Endpoint de negocio (hace trabajo de servidor): margen mayor.
    'http_req_duration{endpoint:pizza}': ['p(95)<1000'],
    // Corrección funcional bajo carga.
    checks: ['rate>0.99'],
    valid_pizza_rate: ['rate>0.99'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

const restrictions = () => ({
  maxCaloriesPerSlice: 500 + Math.floor(Math.random() * 500),
  mustBeVegetarian: Math.random() < 0.3,
  excludedIngredients: [],
  excludedTools: [],
  maxNumberOfToppings: 6,
  minNumberOfToppings: 2,
});

export default function () {
  group('home: frase y nombres', () => {
    const quotes = http.get(`${BASE_URL}/api/quotes`, { tags: { endpoint: 'quotes' } });
    check(quotes, {
      'quotes 200': (r) => r.status === 200,
      'quotes no vacío': (r) => (r.json('quotes') || []).length > 0,
    });

    const names = http.get(`${BASE_URL}/api/names`, { tags: { endpoint: 'names' } });
    check(names, {
      'names 200': (r) => r.status === 200,
      'names no vacío': (r) => (r.json('names') || []).length > 0,
    });
  });

  sleep(1 + Math.random()); // think time: el usuario elige restricciones

  group('recomendación de pizza', () => {
    const body = restrictions();
    const res = http.post(`${BASE_URL}/api/pizza`, JSON.stringify(body), {
      headers: { 'Content-Type': 'application/json', Authorization: `token ${AUTH_TOKEN}` },
      tags: { endpoint: 'pizza' },
    });
    pizzaDuration.add(res.timings.duration);

    const ok = check(res, {
      'pizza 200': (r) => r.status === 200,
      'pizza tiene nombre': (r) => typeof r.json('pizza.name') === 'string',
      // Observado: ingredients incluye 3 de base (aceite, tomate, mozzarella) + toppings.
      'respeta mín/máx de toppings': (r) => {
        const toppings = (r.json('pizza.ingredients') || []).length - BASE_INGREDIENTS;
        return toppings >= body.minNumberOfToppings && toppings <= body.maxNumberOfToppings;
      },
      'respeta vegetariana': (r) =>
        !body.mustBeVegetarian ||
        (r.json('pizza.ingredients') || []).every((i) => i.vegetarian === true),
    });
    validPizzas.add(ok);
    if (!ok && res.status === 200) {
      // Evidencia para analizar la falla funcional sin inundar la salida.
      const p = res.json('pizza');
      console.warn(
        `Pizza inválida id=${p.id} restricciones=${JSON.stringify(body)} ` +
          `ingredientes=${JSON.stringify(p.ingredients.map((i) => i.name))}`,
      );
    }
  });

  sleep(1 + Math.random() * 2);
}
