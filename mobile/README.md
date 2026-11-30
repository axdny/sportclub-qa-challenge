# Mobile – App SportClub (flujo no socio)

**Dispositivo de la exploración:** iPhone 15, iOS 27.2.1, App SportClub 2.5.1, 30/11/2026. Ingreso con "Ingresar sin registro".
Evidencias: `evidencias/mobile/` (el mapeo de capturas está en `evidencias/mobile/README.md`).

## 1.2 / 1.3 Unit e integración – Sección seleccionada: **Sedes (buscador, filtros y distancia)**

**Por qué esta sección:** es la funcionalidad de más valor para un no socio, porque decide si se asocia según qué sede tiene cerca. También es donde aparecieron los defectos más relevantes (BUG-MOB-01 y BUG-MOB-02).

### Comportamiento representado (`mobile/src/sedes/`)

| Componente | Responsabilidad |
|---|---|
| `normalize` / `matchesText` | Búsqueda por nombre, barrio o dirección, sin distinguir mayúsculas ni acentos |
| `filterSedes` | Combina el texto, los chips de Plan (Flex/Plus/Total/Elite, en OR entre sí), la provincia, la actividad y el servicio |
| `hasActiveFilters` | Decide si se ofrece "Limpiar filtros" |
| `distanceKm` / `formatDistance` | Distancia Haversine y formato de la card ("0.3 km") |
| `qrAccess` | El botón QR central bloquea a los no socios con un mensaje |
| `SedesScreen` | Orquesta API + ubicación + filtros y devuelve el estado de la pantalla (resultados, vacío o error) |

### Supuestos

- Los filtros se combinan con AND entre sí y los chips de Plan con OR. Con una provincia elegida, nunca se muestran sedes de otra provincia (justo lo que la app real no respeta: BUG-MOB-01).
- Con la ubicación denegada, el listado se ordena por nombre y sin distancia. Con permiso, por cercanía. No pude observar el caso de ubicación denegada.
- Sin conexión, la pantalla muestra error con reintento. No pude observarlo: queda como caso a validar.
- Las coordenadas de las sedes de prueba son aproximadas y las sedes de GBA Norte son ficticias.

### Casos implementados

- **Unit** (`tests/unit/sedeFilters.test.ts`, 24 casos): normalización, coincidencia de texto, cada filtro solo y combinado, filtros activos, distancia y formato, y acceso al QR.
- **Integración** (`tests/integration/sedesScreen.integration.test.ts`, 7 casos). Usa los componentes reales `SedesScreen`, `filterSedes`, `distanceKm`, `formatDistance` y `hasActiveFilters`. **Se simulan** solo los bordes: `SedesApi` (backend) y `LocationProvider` (GPS y permisos). Valida:
  - el orden por cercanía;
  - la búsqueda "Palermo" de punta a punta;
  - el caso Plus + GBA Norte (BUG-MOB-01);
  - el estado vacío;
  - el permiso denegado;
  - el GPS sin señal;
  - la API caída.

**Herramienta:** Vitest (la misma que en web), `npm run test:component`.

## 1.4 E2E – Diseño con Maestro (no ejecutado)

**Flujo:** HOME_NO_SOCIOS → TAB_SEDES → PANEL_FILTROS → buscar "Palermo" → LISTA_SEDES → DETALLE_SEDE, más el negativo sin resultados. Script: `mobile/e2e/buscar-sede-no-socio.yaml`.

**Por qué este flujo:** recorre la funcionalidad principal para un no socio, termina en un resultado verificable (el detalle de la sede) y es el mismo flujo que el E2E web, así que permite comparar plataformas.

**Por qué Maestro:** los flujos se escriben en YAML (bajo mantenimiento), espera automáticamente, sirve para iOS y Android, y es más simple de integrar a CI que Appium.

**Limitación:** el script no se ejecutó. No había emulador ni dispositivo automatizable disponible y la instalación de herramientas en la máquina tiene restricciones de permisos. Queda como próximo paso.

### Identificación de componentes y pedidos de testabilidad

| Componente | Cómo se identificó | Limitación | Pedido al equipo de desarrollo |
|---|---|---|---|
| Botón de filtros (ícono ⚙ en "Filtros") | Por el texto vecino "Filtros" | Ícono sin texto ni `accessibilityLabel`: el lector de pantalla no lo anuncia | `accessibilityLabel="Abrir filtros"` + `testID="sedes_filters_button"` |
| Tab "Sedes" | `text: "Sedes"` + `index` | El título de la pantalla y el tab tienen el mismo texto | `testID="tab_sedes"` |
| Botón QR central | — | Solo ícono, sin etiqueta accesible | `accessibilityLabel="Escanear QR"` + `testID="tab_qr"` |
| Card de sede / "Ver más" | Por el título de la sede | Un "Ver más" por card: un selector por texto es ambiguo | `testID="sede_card_<id>"` en cada card |
| Íconos de actividades (detalle) | — | Solo íconos, sin texto | Etiqueta accesible por actividad |
| Marcadores del mapa | No automatizable por texto | Los mapas nativos de Google no exponen los pines | Verificar el mapa con tests de componente, no con E2E |
