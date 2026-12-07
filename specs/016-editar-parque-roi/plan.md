# Implementation Plan: Edición de datos del parque y de ROI

**Branch**: `016-editar-parque-roi` | **Date**: 2026-12-07 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/016-editar-parque-roi/spec.md`

## Summary

Agregar un menú "⋯" (Editar Parque / Editar ROI) en el encabezado de Performance y ROI (GDD y GDCV), visible para HINS Admin y AGC, que abre dos paneles laterales: datos generales del parque (incluida la subida de foto) y supuestos financieros (monto, plazo, O&M en u$s/kWp, generación estimada Año 1, degradación, escenarios). Enfoque: ampliar el tipo `Parque`, módulos puros con tests (parseo es-AR, diffs, conversión O&M, períodos Año 1, escenarios, validación de foto), Server Actions para PATCH/PUT/POST JSON, Route Handlers para la foto (multipart y binario autenticado) y para cargar los datos del panel ROI, y componentes shadcn (`DropdownMenu`, `Sheet`, `Collapsible`).

## Technical Context

**Language/Version**: TypeScript strict, Node 20, Next.js 16.2.4 (App Router), React 19.2

**Primary Dependencies**: shadcn/Radix (`radix-ui`), Tailwind v4, lucide-react. Sin dependencias nuevas.

**Storage**: N/A (backend HINS vía `apiFetch`, `HINS_API_BASE_URL`)

**Testing**: vitest (`pnpm test`), tests en `tests/lib/*.test.ts`

**Target Platform**: Web (SSR); roles HINS_ADMIN / AGC editan; GDD_OWNER / SOCIO no ven el menú

**Project Type**: web-application (solo front; backend ya entregado, con dependencia de roles)

**Performance Goals**: ver SC-007 del spec (abrir panel ROI < 1 s con backend local en 1 request agregada; guardar < 2 s)

**Constraints**: token httpOnly → todo pasa por Server Actions / Route Handlers; foto ≤ 5 MB (no apta para Server Action con límite 1 MB); formato numérico es-AR; solo campos modificados en PATCH

**Scale/Scope**: 2 encabezados, 4 páginas, 3 componentes nuevos, 3 Route Handlers, 2 Server Actions, 5 módulos puros

## Constitution Check

| Principio | Evaluación |
|---|---|
| I Type Safety | PASS. `Parque` ampliado y nuevos tipos (`GeneracionEstimadaMes`, `EscenarioProyeccion`, `UpdateParqueDto`) en `lib/api/types.ts`; sin `any`. |
| II Server/Client | PASS. Lecturas en Server Components y Route Handler; escrituras JSON en Server Actions; foto por Route Handler (multipart). El cliente nunca llama al backend directo. |
| III Test-first | PASS. Toda la lógica (parseo, validación, diffs, O&M, períodos Año 1, escenarios, foto, permisos) en módulos puros con tests escritos antes. |
| IV UI accesible | PASS. `DropdownMenu`, `Sheet`, `Collapsible`, `Label`, `Input`, `hins-tooltip` existentes; labels asociados, foco en el panel, Escape cierra, errores con `aria-describedby`/`aria-invalid`. Unidad al costado como patrón compartido `InputConUnidad` (se usa > 1 vez). |
| V Simplicidad | PASS. Sin deps ni config nueva (confirmación con mensaje de estado propio, sin librería de toast; `<select>` nativo); estado local de formulario; sin flags. Un `<img>` plano para la foto autenticada (justificado en research R2). |

Re-evaluado tras Phase 1: PASS. Complexity Tracking vacío.

## Project Structure

### Documentation (this feature)

```text
specs/016-editar-parque-roi/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── backend-api.md
│   └── frontend-boundaries.md
├── checklists/requirements.md
└── tasks.md            # /speckit-tasks
```

### Source Code (repository root)

```text
lib/api/
├── types.ts                      # Parque ampliado, UpdateParqueDto, GeneracionEstimadaMes, EscenarioProyeccion, DTOs
├── parques.ts                    # + updateParque, uploadFotoParque (multipart), fetchFotoParque (stream)
├── proyecciones.ts               # NUEVO: listGeneracionEstimada, cargarGeneracionEstimada, borrarGeneracionMes,
│                                 #        listEscenarios, crearEscenario, actualizarEscenario
├── client.ts                     # + soporte de body FormData / respuesta binaria (sin forzar Content-Type JSON)
lib/
├── numero-es-ar.ts               # NUEVO puro
├── parque-edicion.ts             # NUEVO puro: form state, validación, diff, inicioOperaciones
├── roi-edicion.ts                # NUEVO puro: O&M, Año 1, total, escenarios, en operación, validación, diff
├── foto-parque.ts                # NUEVO puro: validarArchivoFoto, constantes tipos/tamaño
├── parque-permisos.ts            # NUEVO puro: puedeEditarParque
app/
├── actions/parque-edicion.ts     # NUEVO: actualizarParqueAction, guardarRoiAction
├── api/parques/[parqueId]/foto/route.ts          # NUEVO: GET (proxy binario), PUT (multipart)
├── api/parques/[parqueId]/edicion-roi/route.ts   # NUEVO: GET parque + generación + escenarios
├── gdd/performance/page.tsx, gdd/roi/page.tsx    # pasan edicion={{ parque, puedeEditar }}
├── gdcv/performance/page.tsx, gdcv/roi/page.tsx  # idem
components/
├── parque-edicion/
│   ├── ParqueAccionesMenu.tsx    # NUEVO: "⋯" + estado de qué panel está abierto
│   ├── EditarParqueSheet.tsx     # NUEVO
│   ├── EditarRoiSheet.tsx        # NUEVO (carga lazy vía edicion-roi)
│   ├── FotoParqueField.tsx       # NUEVO: miniatura, Cambiar, preview, error
│   ├── GeneracionAnio1Grid.tsx   # NUEVO
│   └── EscenariosSection.tsx     # NUEVO (Collapsible)
├── ui/input-con-unidad.tsx       # NUEVO compartido: Input + sufijo/prefijo (kWp, u$s, %, años)
├── gdd/GddPageHeading.tsx        # + prop edicion → ParqueAccionesMenu
├── gdcv/GdcvPageHeading.tsx      # + prop edicion → ParqueAccionesMenu
lib/sheet-layout.ts               # (sin cambios; usa perfil "notifications")
tests/lib/
├── numero-es-ar.test.ts, parque-edicion.test.ts, roi-edicion.test.ts,
├── foto-parque.test.ts, parque-permisos.test.ts
```

**Structure Decision**: proyecto Next.js único. Capa de datos en `lib/api`, lógica pura en `lib/`, UI en `components/parque-edicion/`, límites server en `app/actions` y `app/api`. `DashboardDownloadsMenu` queda intacto (descargas fuera de alcance).

## Dependencias externas / riesgos

1. **Roles en backend** (bloqueante para AGC): `PATCH /parques/:id`, `PUT /parques/:id/foto`, `PUT|DELETE generacion-estimada`, `POST|PATCH escenarios` hoy solo `HINS_ADMIN`. Pedir al backend agregar `AGC`. Mitigación: front muestra error 403 claro; `puedeEditarParque` es el único punto a ajustar si se decide esperar.
2. **Swagger desactualizado**: el server local no expone aún `/parques/{id}/foto`; reiniciar backend antes de probar.
3. **Guardado ROI no atómico** (3 recursos): resultado por sección y reintento (FR-021).

## Complexity Tracking

Sin violaciones.
