# Informe final de testing – Challenge QA SportClub Tecnología

**Candidato:** Andrés Dalmau · **Fecha de ejecución:** 30/11/2026 · **Entrega:** 02/12/2026

## 1. Resumen

| Bloque                   | Alcance                                                                              | Resultado                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| Web – exploratorio       | Home, planes, buscador de sedes, detalle de sede, 404, requests, accesibilidad y SEO | 16 casos · **2 bugs** · 7 observaciones                                       |
| Web – automatización     | Unit + integración (planes) · E2E Playwright (sedes y planes)                        | **34/34** unit/integración · **10/10** E2E                                    |
| Mobile – exploratorio    | App 2.5.1 en iPhone 15 (iOS 27.2.1), flujo "Ingresar sin registro"                   | 14 casos · **3 bugs** · 5 observaciones                                       |
| Mobile – automatización  | Unit + integración (sedes) · E2E diseñado con Maestro                                | **31/31** (24 unit + 7 integración) · E2E **no ejecutado** (ver limitaciones) |
| API – DummyJSON          | Bloque A (auth) + Bloque B (products)                                                | **25/25** · 3 defectos y 1 observación documentados                           |
| Performance – QuickPizza | Load test moderado con k6, 10 VUs, 3,5 min                                           | **Todos en verde** · p95 288 ms · 0 % de errores                              |
| Bonus CI/CD              | Jenkins + GitHub                                                                     | Diagrama, `Jenkinsfile` y criterios                                           |

**Riesgo principal encontrado:** el filtro de provincia de la app no tiene efecto (BUG-MOB-01, reproducido 2 de 2 veces, con y sin plan): con "GBA Norte" se listan sedes de CABA ordenadas por distancia. Un no socio ve sedes de otra provincia en el flujo que usa para decidir si se asocia. En la web, la búsqueda sin resultados queda cargando indefinidamente (BUG-WEB-01), un caso que la app sí resuelve bien.

## 2. Enfoque y criterio de priorización

Las pruebas se priorizaron por **riesgo de negocio para un no socio**: lo que más pesa es lo que influye en la decisión de asociarse.

1. **Encontrar una sede cercana** (buscador, filtros, distancia y detalle): es el motivo principal para usar la app y la landing sin ser socio. → Prioridad Alta.
2. **Ver planes y precios y llegar al checkout:** es la conversión. Se validó sin contratar: solo los precios y el destino del link.
3. **Funciones de socio bloqueadas correctamente** (QR y beneficios): que el bloqueo sea claro y no rompa la app.
4. **Robustez y calidad:** estados vacíos y de error, rutas inválidas, accesibilidad, SEO y consistencia entre plataformas.

Elegí **Sedes** como sección para unit, integración y E2E en las dos plataformas, con la misma lógica en web y app. Así las pruebas se pueden comparar entre plataformas y aparecen inconsistencias como BUG-WEB-01 contra MOB-07.

## 3. Hallazgos

El detalle con el formato de reporte (ENVIRONMENT, PRE-CONDITIONS, STEPS, ACTUAL y EXPECTED RESULT) está en `docs/bugs.md`.

| ID               | Hallazgo                                                                                                                                                                                              | Severidad            |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| BUG-MOB-01       | App: el filtro de provincia se ignora; "GBA Norte", con o sin plan, muestra sedes de CABA                                                                                                             | Alta                 |
| BUG-WEB-01       | Web: búsqueda sin resultados → skeleton infinito, sin mensaje                                                                                                                                         | Media                |
| BUG-WEB-02       | Web: `/sedes/<slug inexistente>` muestra plantilla vacía con "undefined" en vez de 404                                                                                                                | Media                |
| BUG-MOB-02       | App: el horario se corta en el detalle de sede                                                                                                                                                        | Media                |
| BUG-MOB-03       | App: card de sede sin imagen                                                                                                                                                                          | Baja                 |
| BUG-API-01/02/03 | DummyJSON: 500 con token malformado · password y datos bancarios en `/auth/me` · alta sin validación                                                                                                  | Media / Alta / Media |
| OBS              | Accesibilidad (8 `h1`, imágenes sin `alt`, íconos sin etiqueta), `target="blank"`, sin `data-testid`, botón QR flotante que tapa contenido, taxonomía de planes y provincias distinta entre app y web | Baja                 |

## 4. Testing funcional de API (DummyJSON)

**Herramientas:** Playwright `request` (suite automatizada en TypeScript, con reportes HTML y JUnit) y una colección **Bruno** (`api/bruno/`) para ejecución manual. Bruno guarda la colección como archivos de texto versionables en git, sin cuenta en la nube.

**Encadenamiento de requests:**

- El `accessToken` del login se usa en `/auth/me` y se valida que el usuario coincida campo por campo.
- El `refreshToken` genera un token nuevo, distinto del anterior, que sigue identificando al mismo usuario.
- El listado se compara con el detalle de cada producto.
- `/products/categories` define la categoría que después se filtra.
- El `id` devuelto por el alta se busca y se comprueba que no persiste.

**Validaciones:** status code, `content-type`, estructura (campos y tipos), contenido (valores y orden), el payload del JWT (`exp - iat` según `expiresInMins`) y la ausencia de datos sensibles.

**Comportamientos interpretados:**

- Las escrituras de DummyJSON son **simuladas**: responden como si guardaran, pero no persisten. Los tests lo verifican explícitamente.
- DummyJSON también setea la cookie `accessToken`. En el navegador, `/auth/me` "funciona sin token" por esa cookie. Por eso los tests usan contextos sin cookies previas y validan el header `Authorization`.
- El token sin el prefijo `Bearer` también se acepta (OBS-API-02).

Los 4 defectos conocidos se automatizaron con `test.fail()`: la suite queda verde y avisa cuando se corrigen.

## 5. Performance (QuickPizza)

Detalle en `perf/RESULTS.md`.

- **Escenario:** home (`GET /api/quotes`, `GET /api/names`) + recomendación (`POST /api/pizza`).
- **Modelo de carga:** cerrado, `ramping-vus` de 0→5→10→0 en 3,5 minutos, con think time de 1 a 3 s (unas 5 req/s). Carga moderada a propósito, por ser un entorno compartido.

| Métrica | Umbral | Resultado |
|---|---|---|
| Errores HTTP | < 1 % | 0 % (0 de 984) |
| p95 global / p99 global | < 800 ms / < 1500 ms | 288 ms / 370 ms |
| p95 `POST /api/pizza` | < 1000 ms | 327 ms |
| Checks funcionales | > 99 % | 99,96 % |

**Conclusión:** el servicio fue estable y sin degradación al duplicar los usuarios. El piso de ~175 ms es latencia de red; el POST suma unos 80 ms de procesamiento en el servidor. Hubo 1 de 328 respuestas que no cumplió la regla de toppings: puede ser un defecto funcional o un error en el supuesto del chequeo. Se agregó un log para confirmarlo.

## 6. Automatización

| Nivel | Web | Mobile |
|---|---|---|
| **Unit** (Vitest) | `web/src/plans`: formato ARS, precio mensual/anual, regla de tope del Plan Flex, armado de cards | `mobile/src/sedes`: normalización de texto, filtros combinados, distancia y formato, acceso al QR |
| **Integración** (Vitest) | Servicio → repositorio → mapeo → presenter → pricing. **Simulado:** el cliente HTTP de la API de planes | Pantalla → filtros → distancia → estado. **Simulados:** la API de sedes y el GPS y sus permisos |
| **E2E** | Playwright: "Encontrar mi sede" (`/` → `/sedes` → `/sedes/50-palermo`) + planes. Chromium, Firefox y Pixel 7 | Maestro: Home no socio → Sedes → Filtros → "Palermo" → Detalle (diseñado) |

**Diferencia entre unit e integración:** el unit prueba una función aislada con datos fijos. La integración prueba que varios componentes reales colaboren, y solo reemplaza los bordes que no se controlan (red y GPS). Por ejemplo, el mismo caso Plus + GBA Norte se prueba en `filterSedes` (unit) y en `SedesScreen` con la API simulada (integración).

**Estrategia de selectores (web):** roles accesibles (`getByRole`) primero, después placeholder y por último `href` de dominio (`/sedes/<slug>`). Se evitan las clases porque el sitio usa CSS Modules con hash que cambian en cada build. Para las esperas se usa la respuesta de `/v1/sedes` (`waitForResponse`) en lugar de `sleep`.

**Testabilidad mobile:** íconos sin `accessibilityLabel` (filtros, QR, actividades), textos duplicados ("Sedes" como título y como tab) y "Ver más" repetido en cada card. El pedido concreto a desarrollo (`testID` y `accessibilityLabel` por componente) está en `mobile/README.md`.

## 7. CI/CD (bonus)

Detalle y diagrama en `ci/README.md` y `ci/cicd-flow.png`.

| Momento           | Pruebas                                                  | Efecto del resultado         |
| ----------------- | -------------------------------------------------------- | ---------------------------- |
| PR a `dev`        | Unit + integración + API smoke (< 3 min)                 | **Bloquea** el merge         |
| Merge a `dev`     | E2E smoke                                                | Alerta en Teams              |
| `stg`             | Regresión completa (API + web en 3 navegadores + mobile) | **Bloquea** el pase a `main` |
| `main`            | Smoke de solo lectura                                    | Alerta + evaluar rollback    |
| Nightly / semanal | Regresión sobre dev / k6 sobre stg                       | Tendencias                   |

## Anexos

| Contenido | Ubicación |
|---|---|
| Casos de prueba | `docs/casos-de-prueba.xlsx` |
| Bugs y observaciones | `docs/bugs.md` |
| Evidencias | `evidencias/web`, `evidencias/mobile` (con mapeo en su README), `evidencias/ejecucion`, `evidencias/perf` |
| Código | `api/`, `web/`, `mobile/`, `perf/`, `ci/` · cómo ejecutarlo en `README.md` |
