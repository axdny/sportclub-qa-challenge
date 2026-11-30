# Performance – QuickPizza (k6)

**Ejecución:** 30/11/2026, desde Buenos Aires · k6 portable · script `perf/quickpizza.k6.js`
**Evidencia:** `perf/results/summary.json` + captura de consola en `evidencias/perf/`

## Diseño

| Aspecto | Decisión | Justificación |
|---|---|---|
| Escenario | Home (GET `/api/quotes`, GET `/api/names`) + recomendación (POST `/api/pizza`) | Es el flujo principal del producto; el POST es el único que hace trabajo de servidor. |
| Tipo de prueba | **Load test moderado** (no stress, no spike) | Entorno público compartido: se mide comportamiento bajo carga normal, no el punto de ruptura. |
| Modelo de carga | Cerrado, `ramping-vus`: 0→5 (30 s), 5 (1 min), 5→10 (30 s), 10 (1 min), 10→0 (30 s) | Rampa gradual para ver si la latencia se degrada al duplicar usuarios. |
| Think time | 1–2 s entre home y pedido, 1–3 s al final | Simula un usuario real; mantiene la tasa en ~5 req/s. |
| Duración | ~3,5 min | Suficiente para estabilizar métricas sin sobrecargar el servicio. |

## Criterios de aceptación (thresholds)

| Métrica | Umbral | Resultado | Estado |
|---|---|---|---|
| `http_req_failed` | < 1 % | **0 %** (0 de 984) | ✅ |
| `http_req_duration` p95 | < 800 ms | **288 ms** | ✅ |
| `http_req_duration` p99 | < 1500 ms | **370 ms** | ✅ |
| `/api/quotes` p95 | < 500 ms | **179 ms** | ✅ |
| `/api/names` p95 | < 500 ms | **181 ms** | ✅ |
| `/api/pizza` p95 | < 1000 ms | **327 ms** | ✅ |
| `checks` | > 99 % | **99,96 %** (2623 de 2624) | ✅ |
| `valid_pizza_rate` | > 99 % | **99,70 %** (327 de 328) | ✅ |

## Volumen

| Métrica | Valor |
|---|---|
| Requests totales | 984 (4,62 req/s promedio) |
| Iteraciones (usuarios completos) | 328 (1,54 it/s) |
| VUs máximo | 10 |
| Duración de iteración | p50 4,1 s · p95 5,2 s (incluye think time) |
| Datos | 943 KB recibidos · 265 KB enviados |

## Latencias por endpoint (ms)

| Endpoint | avg | p50 | p90 | p95 | p99 | max |
|---|---|---|---|---|---|---|
| GET /api/quotes | 176 | 175 | 179 | 179 | 187 | 240 |
| GET /api/names | 177 | 175 | 179 | 181 | 195 | 411 |
| POST /api/pizza | 256 | 252 | 295 | 327 | 443 | 600 |

## Análisis

1. **Estable bajo la carga probada.** Sin errores HTTP y con todos los thresholds en verde. Al pasar de 5 a 10 VUs no hubo degradación visible: las lecturas quedan planas en ~175 ms.
2. **El piso de ~160–175 ms es red, no servidor.** `http_req_waiting` ≈ `http_req_duration`, y la conexión y el TLS solo pesan en el primer request de cada VU (p99 connecting 29 ms). La mayor parte del tiempo es la latencia de ida y vuelta desde Argentina hasta el servicio.
3. **POST /api/pizza suma ~80 ms sobre las lecturas** (p50 252 vs 175 ms). Ese es el costo real de procesamiento del servidor. Su cola es más larga (p99 443, max 600 ms), lo esperable en un endpoint que arma combinaciones al azar.
4. **Hallazgo funcional bajo carga:** 1 de 328 pizzas no cumplió el chequeo de cantidad de toppings. El chequeo asume 3 ingredientes base (aceite, tomate y queso), un supuesto deducido de respuestas observadas. Hay dos explicaciones posibles: el servicio a veces no respeta `minNumberOfToppings`/`maxNumberOfToppings`, o algunas masas tienen otra cantidad de ingredientes base. El script ahora registra el payload de la pizza que falla para confirmarlo en la próxima corrida.

## Limitaciones y próximos pasos

- Una sola corrida, desde una sola ubicación y en un entorno compartido: los números indican una tendencia, no son una línea base formal. Conviene repetirla 3 veces y comparar.
- No se buscó el punto de ruptura, por la consigna. En un entorno propio, el siguiente paso sería un stress test escalonado (por ejemplo, 10→50→100 VUs) con un modelo abierto (`ramping-arrival-rate`) para medir la capacidad en req/s.
- Sumar métricas del servidor (CPU, memoria, base de datos) para correlacionar, porque desde el cliente solo se ve la latencia total.
