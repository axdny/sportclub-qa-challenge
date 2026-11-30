# QA Challenge – SportClub Tecnología

Resolución del challenge QA Semi Senior: **Web**, **API (DummyJSON)**, **Performance (QuickPizza)**,
**Mobile (exploratorio + unit + integración)** y **Bonus CI/CD**.

## Stack y por qué

| Necesidad | Herramienta | Motivo |
|---|---|---|
| Unit e integración | **Vitest** | Rápido, TypeScript nativo, mocks incluidos (`vi.fn`). |
| E2E Web | **Playwright** | Multi-navegador y viewport mobile en una sola config, auto-waits, traces. |
| API | **Playwright `request`** + colección **Bruno** | Mismo runner y reportes que el E2E; Bruno para ejecutar a mano (colección versionable en texto). |
| Performance | **k6** | Script en JS versionable, thresholds como criterio de aceptación, liviano para un entorno compartido. |
| CI/CD | **Jenkins** (`Jenkinsfile`) + GitHub | Según el escenario planteado. |

## Estructura

```
api/        tests Playwright (auth.spec.ts, products.spec.ts) + colección Bruno
web/        src/plans (modelo simplificado), tests/unit, tests/integration, e2e (Playwright)
mobile/     src (modelo simplificado), tests/unit, tests/integration, e2e (diseño)
perf/       quickpizza.k6.js + results/
ci/         Jenkinsfile, diagrama y decisiones
docs/       informe final, casos de prueba, bugs
evidencias/ capturas web y mobile
```

## Cómo correrlo

Requisitos: Node 20+ y [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/). Sin permisos de administrador
se puede usar el binario portable de los [releases de k6](https://github.com/grafana/k6/releases/latest)
(`k6-vX.Y.Z-windows-amd64.zip`) descomprimido en `tools/` (ignorada por git) y correr
`tools\<carpeta>\k6.exe run perf/quickpizza.k6.js --summary-export=perf/results/summary.json`.

```bash
npm install
npx playwright install chromium firefox

npm run test:component   # unit + integración (web y mobile)
npm run test:api         # DummyJSON (Bloque A y B)
npm run test:e2e         # Web E2E en Chromium
npm run test:e2e:all     # Web E2E en Chromium, Firefox y viewport mobile (Pixel 7)
npm run perf             # k6 contra QuickPizza (~3,5 min)
npm run report           # reporte HTML de Playwright
```

Los tests marcados con `test.fail()` documentan **defectos conocidos**: pasan mientras el bug
exista y avisan cuando se corrige (ver `docs/bugs.md`).

## Consideraciones

- Sin pruebas de carga, destructivas ni transaccionales sobre servicios de SportClub. El E2E de planes
  valida el link de checkout **sin** abrirlo.
- Los E2E web corren con pocos workers para no generar carga sobre la landing productiva.
- DummyJSON simula las escrituras (no persisten); los tests lo validan explícitamente.
