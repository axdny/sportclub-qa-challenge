# Bonus: propuesta de CI/CD (GitHub + Jenkins)

Objetivo: correr las pruebas del challenge en los momentos donde aportan más, con un costo
de tiempo razonable, y que su resultado **decida** si un cambio avanza.

## Flujo propuesto

```mermaid
flowchart LR
  subgraph GH[GitHub]
    FB[feature/*] -->|Pull Request| PR{{PR a dev}}
  end

  PR -->|webhook| J1[Jenkins: PR build]
  J1 --> U[Unit + Integration<br/>Vitest ~1 min]
  U --> A[API smoke<br/>Playwright ~1 min]
  A -->|verde| M1[Merge permitido]
  A -->|rojo| X1[PR bloqueado<br/>+ comentario en PR]

  M1 --> DEV[(Deploy DEV)]
  DEV --> S[E2E smoke DEV<br/>API + Web Chromium ~5 min]
  S -->|rojo| N1[Teams #qa + autor del commit]

  DEV -.promoción.-> STG[(Deploy STG)]
  STG --> R[Regresión completa en paralelo<br/>API · Web Chrome/Firefox/Mobile · Mobile Maestro<br/>~20 min]
  R -->|verde| G{Aprobación manual}
  R -->|rojo| X2[Release bloqueado]
  G --> PROD[(Deploy PROD - main)]
  PROD --> SP[Smoke PROD solo lectura<br/>~3 min]
  SP -->|rojo| RB[Alerta + evaluar rollback]

  CRON1[[Nightly L-V 02:00]] --> RN[Regresión sobre DEV]
  CRON2[[Semanal dom 03:00]] --> PF[k6 sobre STG]
```

## Momentos del ciclo

| Momento | Qué corre | Por qué | Impacto |
|---|---|---|---|
| PR a `dev` | Unit + integración + API smoke | Rápido (< 3 min), no depende de un ambiente desplegado | **Bloqueante** (check requerido en GitHub branch protection) |
| Merge a `dev` (post-deploy) | E2E smoke (API + Web Chromium) | Valida que lo desplegado funciona de punta a punta | No bloquea el merge (ya ocurrió), pero alerta y se arregla antes de promover |
| Push a `stg` | Regresión completa: API, Web en 3 navegadores/viewports, Mobile E2E | Es el gate de release: máxima cobertura | **Bloqueante** para pasar a `main` |
| `main` (PROD) | Smoke de solo lectura | Confirmar que el deploy no rompió lo crítico | Alerta inmediata + evaluar rollback |

## Estrategia de recurrencias

- **Por evento:** cada PR y cada push a `dev`/`stg`/`main` (webhook de GitHub).
- **Nightly (L-V 02:00, DEV):** regresión completa, para detectar fallas que no dependen del código propio (datos, servicios externos, cambios de terceros).
- **Semanal (domingo 03:00, STG):** performance con k6 (carga moderada) para ver tendencias de p95 y tasa de error. Nunca en PR (ruido y tiempo) ni en producción.
- `disableConcurrentBuilds(abortPrevious)`: un push nuevo al mismo PR cancela la corrida anterior.

## Comunicación de resultados

- **GitHub:** status check en el PR (verde/rojo) + comentario con link al reporte cuando falla.
- **Jenkins:** JUnit (tendencias), reporte HTML de Playwright, traces y videos de fallas como artefactos.
- **Teams/Slack #qa:** falla, recuperación (`fixed`) y resultado de releases (`stg`, `main`). No se notifica cada verde para evitar ruido.
- **Performance:** se archiva `summary.json`; si se rompe un threshold el stage queda rojo.

## Restricciones

- Nada destructivo ni transaccional en PROD: sin pagos/checkout, sin `@mutating`.
- Performance solo sobre STG o entornos de práctica, carga moderada y corta.
- Tiempo máximo por pipeline: 45 min; el feedback de PR debe ser < 5 min.
- Tests flaky: 1 retry en CI; si un test necesita el retry más de 3 veces en una semana, se marca `@quarantine` y se abre un ticket (no se ignora en silencio).
- Secrets solo desde Jenkins Credentials, por ambiente; nunca en el repo.
- Mobile E2E requiere agentes con emulador (`android-emulator`): corre solo en `stg` y nightly por costo.
