# Bugs y observaciones reportados

**Severidad:** impacto técnico (Alta / Media / Baja). **Prioridad:** urgencia de negocio (P1 / P2 / P3).
Los bugs de la API y la web tienen un test automatizado con `test.fail()` que pasa mientras el defecto exista.

## Resumen

| ID | Producto | Título | Sev. | Prio. | Automatizado |
|---|---|---|---|---|---|
| BUG-MOB-01 | App | El filtro de provincia no se aplica (con o sin plan) | Alta | P1 | Unit + integración (comportamiento esperado) |
| BUG-WEB-01 | Web | La búsqueda de sedes sin resultados queda cargando para siempre | Media | P2 | E2E sedes #05 |
| BUG-WEB-02 | Web | Una URL de sede inexistente muestra una plantilla vacía con "undefined" | Media | P2 | E2E sedes #06 |
| BUG-MOB-02 | App | El horario de la sede se corta en el detalle | Media | P2 | — |
| BUG-API-01 | DummyJSON | Un token malformado devuelve 500 en vez de 401 | Media | P2 | API #09 |
| BUG-API-02 | DummyJSON | `/auth/me` expone la contraseña y datos bancarios | Alta | P1 | API #10 |
| BUG-API-03 | DummyJSON | `POST /products/add` acepta un body vacío | Media | P3 | API #24 |
| BUG-MOB-03 | App | Card de sede sin imagen | Baja | P3 | — |
| OBS-* | Varios | Observaciones de usabilidad, accesibilidad, SEO y consistencia | Baja | P3 | Parcial |

---

## BUG-MOB-01 — El filtro de provincia no se aplica (con o sin plan)

**Title:** [App][Sedes] Filtro de Provincia "GBA Norte" ignorado: el listado muestra sedes de CABA ordenadas por distancia

**Description:** al filtrar por la provincia "GBA Norte", sola o combinada con un plan, el listado sigue mostrando sedes de CABA ordenadas por cercanía al usuario. El filtro de provincia no tiene efecto: el resultado es igual al de no filtrar. Un no socio que decide asociarse según la cercanía de las sedes ve información incorrecta en el flujo principal de la app.

#### ENVIRONMENT
iPhone 15 · iOS 27.2.1 · App SportClub 2.5.1 (App Store) · Producción · 30/11/2026 · Usuario no socio ("Ingresar sin registro") · Ubicación habilitada (Caballito, CABA)

#### PRE-CONDITIONS
App instalada, sesión como no socio, permiso de ubicación concedido.

#### STEPS
1. Abrir la app y tocar "Ingresar sin registro".
2. Ir al tab "Sedes".
3. Tocar el ícono de filtros.
4. Seleccionar el chip "Plus".
5. En "Provincia", elegir "GBA Norte".
6. Tocar "Aplicar".

#### ACTUAL RESULT
- **Plus + GBA Norte:** "Familia SportClub Evolution Sport Basualdo" (Basualdo 875, Mataderos), "Familia SportClub Bive Pilates Villa Luro" (Av. Rivadavia 9823, CABA) y otras sedes de CABA, a 7.0 km.
- **Solo GBA Norte (sin plan):** "Familia SportClub FenGym Almagro" (Gallo 741, Abasto, CABA) a 2.3 km, "Familia SportClub Virtus Gym" (Av. Chiclana 3769, Boedo) a 2.8 km, etc.
- En los dos casos el orden es por distancia al usuario y no aparecen primero sedes de GBA Norte.

#### EXPECTED RESULT
Solo se muestran sedes de GBA Norte de nivel Plus. Si no hay ninguna, se muestra el estado vacío "No encontramos sedes que coincidan con tu búsqueda."

**Evidencia:** `evidencias/mobile` M11, M12 (Plus + GBA Norte) · M15, M16, M17 (solo GBA Norte, reproducido).
**Reproducibilidad:** 2 de 2 intentos, con y sin plan.

---

## BUG-WEB-01 — La búsqueda de sedes sin resultados queda cargando para siempre

**Title:** [Web][/sedes] Búsqueda sin resultados muestra el skeleton de carga indefinidamente

**Description:** si el término no coincide con ninguna sede, la página muestra el placeholder de carga (skeleton) y nunca informa que no hay resultados. El usuario no sabe si la página está cargando o falló. La app sí resuelve este caso con un mensaje (M10), así que además hay una inconsistencia entre plataformas.

#### ENVIRONMENT
https://www.sportclub.com.ar/sedes · Chrome (desktop) · Producción · 30/11/2026

#### PRE-CONDITIONS
Ninguna.

#### STEPS
1. Ir a https://www.sportclub.com.ar/sedes.
2. Escribir "zzzxxyy" en "Buscar por zona o sede...".
3. Esperar 10 segundos.

#### ACTUAL RESULT
Se ven el skeleton de carga gris y el botón "Limpiar filtros", sin ningún mensaje. La respuesta de `/v1/sedes` llega, pero la UI no muestra un estado vacío.

#### EXPECTED RESULT
Un mensaje como "No encontramos sedes que coincidan con tu búsqueda" (igual que en la app) más "Limpiar filtros".

**Evidencia:** `evidencias/web/W04`, `W05` · Test: `web/e2e/sedes.spec.ts` SCENARIO 05.

---

## BUG-WEB-02 — Una URL de sede inexistente muestra una plantilla vacía con "undefined"

**Title:** [Web][/sedes/:slug] Slug inexistente renderiza el detalle vacío con "undefined - undefined"

**Description:** cualquier ruta inexistente redirige correctamente a /404, pero `/sedes/<slug inexistente>` muestra la plantilla del detalle sin datos. Los links viejos o mal escritos (por ejemplo, de una sede dada de baja) dejan al usuario en una página rota. Además, buscadores como Google pueden indexar esas URLs.

#### ENVIRONMENT
https://www.sportclub.com.ar · Chrome (desktop) · Producción · 30/11/2026

#### PRE-CONDITIONS
Ninguna.

#### STEPS
1. Abrir https://www.sportclub.com.ar/sedes/sede-inexistente-qa

#### ACTUAL RESULT
Aparece la cabecera vacía ("Categoría: -", horarios sin valores), "No hay servicios disponibles", "No hay actividades disponibles" y en "Información del Club" el texto "undefined - undefined". El título de la pestaña queda como "SportClub".

#### EXPECTED RESULT
Redirige a /404 ("Tu página no fue encontrada"), como el resto de las rutas inexistentes.

**Evidencia:** `evidencias/web/W08` (bug) y `W09` (404 correcto) · Test: `web/e2e/sedes.spec.ts` SCENARIO 06.

---

## BUG-MOB-02 — El horario de la sede se corta en el detalle

**Title:** [App][Detalle de sede] El texto de horarios se corta horizontalmente

**Description:** en el detalle de la sede, el horario con información adicional no hace salto de línea y se corta ("…PILATES lunes, miércoles y viernes 8:0"). El usuario no puede leer el horario completo de la actividad.

#### ENVIRONMENT
iPhone 15 · iOS 27.2.1 · App SportClub 2.5.1 · Producción · 30/11/2026 · Usuario no socio

#### PRE-CONDITIONS
Sesión como no socio.

#### STEPS
1. Sedes → Filtros → Plus + "GBA Norte" → Aplicar (o buscar "Evolution").
2. Abrir "Familia SportClub Evolution Sport Basualdo".
3. Expandir el panel de detalle y ver "Horarios" → "Lunes".

#### ACTUAL RESULT
"7:00 a 22:00 hs | PILATES lunes, miércoles y viernes 8:0" (cortado en el borde derecho).

#### EXPECTED RESULT
El texto se ajusta en varias líneas y se lee completo.

**Evidencia:** `evidencias/mobile` M14.

---

## BUG-API-01 — Un token malformado devuelve 500 en vez de 401

**Title:** [DummyJSON][GET /auth/me] Token JWT malformado responde 500 Internal Server Error

**Description:** un error del cliente (token inválido) se reporta como error del servidor. Eso confunde a los clientes, que pueden reintentar en vez de pedir un nuevo login, y ensucia el monitoreo de errores 5xx.

#### ENVIRONMENT
https://dummyjson.com · Playwright `request` / Bruno · 30/11/2026

#### PRE-CONDITIONS
Ninguna.

#### STEPS
1. `GET /auth/me` con el header `Authorization: Bearer abc.def.ghi`

#### ACTUAL RESULT
`500` · `{"message":"invalid token"}`

#### EXPECTED RESULT
`401 Unauthorized` con un mensaje de token inválido, igual que cuando falta el token (`401 "Access Token is required"`) o está vencido (`401 "Token Expired!"`).

**Test:** `api/tests/auth.spec.ts` SCENARIO 09 · Bruno `A-Auth/06`.

---

## BUG-API-02 — `/auth/me` expone la contraseña y datos bancarios

**Title:** [DummyJSON][GET /auth/me] La respuesta incluye password, número de tarjeta e IBAN en texto plano

**Description:** el endpoint del usuario autenticado devuelve `password` y el objeto `bank` (`cardNumber`, `cardExpire`, `iban`). Aunque los datos son ficticios, en una API real sería una exposición de datos sensibles (OWASP API3:2023, Broken Object Property Level Authorization). Se reporta por criterio, sabiendo que DummyJSON es un mock.

#### ENVIRONMENT
https://dummyjson.com · 30/11/2026

#### PRE-CONDITIONS
Token válido obtenido con `POST /auth/login`.

#### STEPS
1. `POST /auth/login` con usuario y contraseña válidos.
2. `GET /auth/me` con `Authorization: Bearer <accessToken>`.

#### ACTUAL RESULT
`200` con `password`, `bank.cardNumber`, `bank.cardExpire` y `bank.iban`, además de la IP y la MAC address.

#### EXPECTED RESULT
Solo los datos de perfil necesarios, nunca la contraseña ni datos financieros completos.

**Test:** `api/tests/auth.spec.ts` SCENARIO 10.

---

## BUG-API-03 — `POST /products/add` acepta un body vacío

**Title:** [DummyJSON][POST /products/add] Alta sin campos obligatorios responde 201

#### ENVIRONMENT
https://dummyjson.com · 30/11/2026

#### PRE-CONDITIONS
Ninguna.

#### STEPS
1. `POST /products/add` con body `{}`

#### ACTUAL RESULT
`201` · `{"id":195}`

#### EXPECTED RESULT
`400` indicando los campos requeridos (como mínimo `title`).

**Nota:** DummyJSON simula las escrituras y no persiste nada (documentado). El defecto es la falta de validación.
**Test:** `api/tests/products.spec.ts` SCENARIO 24.

---

## BUG-MOB-03 — Card de sede sin imagen

**Title:** [App][Sedes] La card "Familia SportClub Bive Pilates Villa Luro" no muestra imagen

**Description:** el espacio de la imagen queda vacío, mientras el resto de las cards sí la muestran. Puede faltar la imagen en el backend o la carga puede ser diferida (lazy load) y no completarse. Falta reproducirlo.

**Evidencia:** `evidencias/mobile` M12 (2ª card).

---

## Observaciones (mejoras, sin bloqueo)

| ID | Producto | Observación | Recomendación |
|---|---|---|---|
| OBS-WEB-01 | Web home | 8 `<h1>` en la home, 24 de 64 imágenes sin `alt`, 8 links sin nombre accesible, sin `meta description` ni Open Graph | Un solo `h1`, `alt` descriptivo, `aria-label` en links de íconos, meta tags de SEO |
| OBS-WEB-02 | Web | Links a redes sociales y tiendas con `target="blank"` (sin guion bajo): se reutiliza una misma pestaña llamada "blank" | Usar `target="_blank" rel="noopener noreferrer"` |
| OBS-WEB-03 | Web /sedes | "Limpiar filtros" solo aparece cuando no hay resultados; con resultados filtrados hay que borrar el texto a mano | Mostrarlo siempre que haya un filtro activo (como en la app) |
| OBS-WEB-04 | Web /sedes | `<button>` dentro de `<a>` (HTML inválido, doble foco con teclado) | Usar un solo elemento interactivo |
| OBS-WEB-05 | Web | Sin `data-testid`; las clases son CSS Modules con hash que cambian en cada build | Agregar `data-testid` a los elementos clave |
| OBS-WEB-06 | Web planes | El precio anual es exactamente 12 veces el mensual: no hay incentivo visible para elegir el anual | Validar con negocio si es intencional |
| OBS-WEB-07 | Web /sedes | Localidades con mayúsculas y acentos inconsistentes ("Lujan de cuyo", "Maipu", "Godoy cruz") | Normalizar los datos maestros |
| OBS-MOB-01 | App detalle | Dirección con la localidad duplicada: "Basualdo 875, Mataderos, Bs. As., Mataderos, Buenos Aires." | Revisar la concatenación de la dirección |
| OBS-MOB-02 | App | El botón QR flotante tapa contenido del listado (dirección de una card en Sedes, título en Beneficios) | Agregar espacio inferior (padding) a las listas |
| OBS-MOB-03 | App | Íconos sin texto ni etiqueta accesible: filtros, QR, actividades | `accessibilityLabel` en cada ícono |
| OBS-MOB-04 | App QR | El modal "debes ser socio" solo ofrece iniciar sesión, sin opción para asociarse | Agregar un CTA "Asociate" (oportunidad de conversión) |
| OBS-MOB-05 | App vs Web | La app filtra por plan "Elite", que la web no ofrece; la web usa la provincia "Buenos Aires" y la app "GBA Norte" | Unificar la taxonomía de planes y provincias |
| OBS-API-01 | DummyJSON | `GET /products/abc` devuelve 404 en vez de 400 | Validar el tipo de parámetro |
| OBS-API-02 | DummyJSON | `/auth/me` acepta el token sin el prefijo `Bearer` | Exigir el esquema `Bearer` |
| OBS-PERF-01 | QuickPizza | 1 de 328 pizzas no cumplió el chequeo de cantidad de toppings bajo carga | Confirmar con el log agregado al script |
