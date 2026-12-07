# Quickstart: validar edición de parque y ROI

## Prerrequisitos

- Backend HINS corriendo en `http://localhost:3000` **reiniciado** (para que exponga `PUT /parques/{id}/foto`).
- `.env.local` con `HINS_API_BASE_URL=http://localhost:3000`.
- Usuarios de prueba: uno `HINS_ADMIN`, uno `AGC`, uno `GDD_OWNER`.
- Un proyecto GDD y uno GDCV con parque.

## Comandos

```bash
pnpm test        # módulos puros: numero-es-ar, parque-edicion, roi-edicion, foto-parque, parque-permisos
pnpm lint
pnpm build
pnpm dev         # http://localhost:3001 (o el puerto configurado)
```

## Escenarios

| # | Pasos | Resultado esperado |
|---|---|---|
| 1 | Admin abre `/gdd/performance?proyectoId=…` y pulsa "⋯" | Menú con solo "Editar Parque" y "Editar ROI" |
| 2 | GDD_OWNER abre la misma página | No hay botón "⋯" |
| 3 | Editar Parque: cambiar nombre, mes/año, capacidad → Guardar | Panel cierra, toast, encabezado con nuevo nombre; GET `/parques/{id}` refleja cambios |
| 4 | Editar Parque sin cambios | "Guardar cambios" deshabilitado |
| 5 | Vaciar equipamiento → Guardar | `equipamiento: null` en backend |
| 6 | Capacidad vacía o 0 | Error junto al campo, sin request |
| 7 | Cambiar foto con PNG < 5 MB → Guardar | Miniatura nueva; `fotoUrl` con nuevo `?v=` |
| 8 | Elegir PDF o imagen de 6 MB | Error en cliente; ninguna request de red |
| 9 | Editar ROI en parque con inicio pasado | Aviso "Parque en operación" visible |
| 10 | Cargar monto 21.000.000, plazo 20, O&M 18 u$s/kWp con capacidad 1.250 → Guardar | `costosOperativosAnualesUsd = 22500`; reabrir muestra 18 |
| 11 | Cargar 12 meses (inicio 2024-05) → Guardar | `GET generacion-estimada` con 2024-05..2024-12 y 2025-01..2025-04; total anual coincide |
| 12 | Vaciar un mes con valor → Guardar | Ese período borrado |
| 13 | Expandir escenarios, Conservador −3 / 75 → Guardar | PATCH del escenario; resumen colapsado "Cons -3% / 75%" |
| 14 | Parque sin escenarios → Guardar ROI | Se crean Optimista/Base/Conservador con defaults |
| 15 | PVsyst 250 | Error en la celda, sin request |
| 16 | Cancelar con cambios | Nada persistido |
| 17 | AGC guarda cualquier panel | Hoy: 403 → mensaje de permisos (hasta que backend habilite AGC). Luego: igual que admin |
| 18 | Repetir 1–16 en `/gdcv/performance` y `/gdcv/roi` | Mismo comportamiento con badge GDCV |

Referencias: [contracts/backend-api.md](contracts/backend-api.md), [contracts/frontend-boundaries.md](contracts/frontend-boundaries.md), [data-model.md](data-model.md).
