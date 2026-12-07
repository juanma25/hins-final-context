# Research: Edición de datos del parque y de ROI

**Feature**: 016-editar-parque-roi | **Date**: 2026-12-07

Fuentes: swagger vivo (`http://localhost:3000/docs-json`) y código del backend (`../backend/src/modules/parques`, `../backend/src/modules/proyecciones`).

## R1. Subida de la foto

- **Decision**: Route Handler `PUT /api/parques/[parqueId]/foto` que recibe `multipart/form-data` desde el panel y lo reenvía a `PUT /parques/{id}/foto` del backend (campo `foto`) con el token de la cookie. Validación previa en el cliente (JPG/PNG/WebP, ≤ 5 MB) con función pura `validarArchivoFoto`.
- **Rationale**: El backend ya expone `PUT /parques/:id/foto` (`FileInterceptor('foto')`, JPEG/PNG/WebP, máx. 5 MB, 413 si se excede) aunque el swagger servido aún no lo muestra (server sin reiniciar). Las Server Actions de Next tienen límite de cuerpo de 1 MB por defecto; un Route Handler no, y evita tocar `next.config.ts`. El token es httpOnly, así que el navegador no puede llamar al backend directo.
- **Alternatives**: Server Action con `serverActions.bodySizeLimit: '6mb'` (cambio de config global, descartado); subir a almacenamiento externo y guardar URL (no existe infraestructura).

## R2. Mostrar la foto actual

- **Decision**: Route Handler `GET /api/parques/[parqueId]/foto` que hace stream de `GET /parques/{id}/foto` con el token y devuelve el binario con su `Content-Type`. La miniatura usa `<img src="/api/parques/{id}/foto?v=…">` (el `?v=` viene en `fotoUrl`). Sin foto (404) → marcador con ícono.
- **Rationale**: El backend exige header `Authorization` en el GET; un `<img>` directo no puede enviarlo. El proxy evita object URLs en el cliente y mantiene la caché por versión.
- **Alternatives**: fetch + `URL.createObjectURL` en el cliente (requiere exponer token, descartado). `next/image` no aporta: imagen pequeña y autenticada → `<img>` plano con `eslint-disable` puntual justificado.

## R3. Permisos (HINS Admin + AGC) vs backend

- **Decision**: El front muestra el menú "⋯" a `HINS_ADMIN` y `AGC` (`puedeEditarParque(role)`), según la clarificación. Los errores 403 del backend se muestran como "No tenés permisos para modificar este parque".
- **Hallazgo bloqueante para AGC**: en el backend todas las escrituras usadas son solo `@Roles(HINS_ADMIN)`: `PATCH /parques/:id`, `PUT/DELETE /parques/:id/foto`, `PUT /parques/:parqueId/generacion-estimada`, `POST/PATCH /parques/:parqueId/escenarios`. Hasta que el backend agregue `UsuarioRole.AGC` a esos decoradores, AGC verá el menú pero cada guardado fallará con 403. **Acción**: pedir al backend el cambio de roles (registrado como dependencia en spec y en tasks).
- **Alternatives**: mostrar el menú solo a HINS Admin hasta que el backend cambie (contradice la clarificación; se puede activar cambiando una línea en `puedeEditarParque` si el backend no se ajusta a tiempo).

## R4. Dónde se cargan los datos del panel

- **Decision**: Las páginas (Server Components) ya resuelven `context.parque` y el rol; pasan al encabezado `parque` y `puedeEditar`. Los datos extra del panel ROI (generación estimada y escenarios) se cargan al abrir el panel desde un Route Handler `GET /api/parques/[parqueId]/edicion-roi` que devuelve `{ parque, generacion, escenarios }`.
- **Rationale**: Performance no necesita generación ni escenarios; cargarlos solo al abrir evita dos llamadas por render. Respeta el Principio II (fetch del cliente siempre a un Route Handler interno). Releer el parque al abrir garantiza valores frescos.
- **Alternatives**: precargar todo en ambas páginas (más llamadas por visita); Server Action de lectura (antipatrón).

## R5. Escrituras

- **Decision**: Server Actions en `app/actions/parque-edicion.ts`:
  - `actualizarParqueAction(parqueId, dto)` → `PATCH /parques/{id}` con solo los campos modificados.
  - `guardarRoiAction(parqueId, payload)` → ejecuta en orden: `PATCH /parques/{id}` (financieros), `PUT generacion-estimada` (meses con valor), `DELETE generacion-estimada/{anio}/{mes}` (meses vaciados), `POST`/`PATCH escenarios`. Devuelve resultado por sección (`parque | generacion | escenarios`) para FR-021.
  - Ambas revalidan `/gdd/performance`, `/gdd/roi`, `/gdcv/performance`, `/gdcv/roi`; el cliente además llama `router.refresh()`.
- **Rationale**: Patrón existente (`lib/crud-action.ts`, `app/actions/costos.ts`). El PATCH de parque ya admite `null` para borrar opcionales.
- **Alternatives**: un endpoint agregado en el backend (no existe; fuera de alcance).

## R6. Inicio de operaciones (mes/año)

- **Decision**: Usar `inicioOperaciones` (`YYYY-MM`) del response y del PATCH; `fechaPuestaEnMarcha` está deprecado para escritura. Selector de año: 2000 … año actual + 5.
- **Rationale**: El DTO de update lo define así y lo guarda en hora Argentina.

## R7. Costo O&M en u$s/kWp

- **Decision**: `costosOperativosAnualesUsd = round2(usdPorKwp × potenciaTotalKwp)`; al mostrar `usdPorKwp = round2(costos / potenciaTotalKwp)`. Con capacidad ≤ 0 el campo se deshabilita. Funciones puras `omUsdPorKwpATotal` / `omTotalAUsdPorKwp`.
- **Rationale**: El backend guarda el total anual en USD; el negocio razona por kWp.

## R8. Generación estimada "Año 1"

- **Decision**: Año 1 = 12 períodos desde `inicioOperaciones` (inclusive). La grilla se rotula Ene–Dic; cada mes calendario se mapea a su `(anio, mes)` dentro de ese período (p. ej. inicio 2024-05 → May–Dic 2024 y Ene–Abr 2025). Valores con dato → `PUT` en un solo lote (≤ 120 registros, valida todo o nada). Meses que tenían valor y se vacían → `DELETE /{anio}/{mes}`. Total anual = suma de los 12 valores mostrados.
- **Rationale**: El backend almacena por `(anio, mes)` y reemplaza los existentes; los meses no enviados no se tocan.
- **Alternatives**: tratar "Año 1" como año calendario del inicio (dejaría meses previos al inicio, que el backend marca como `anteriorAInicioOperaciones`).

## R9. Escenarios

- **Decision**: Buscar por nombre (sin distinguir mayúsculas) "Optimista", "Base", "Conservador". Existente y cambiado → `PATCH`; inexistente → `POST` con los valores mostrados (por defecto 2/100, 0/90, −2/80) solo si el usuario guarda el panel; otros escenarios se ignoran. Rangos: variación −100..1000, PVsyst 0..200.
- **Rationale**: El nombre es único por parque en el backend.
- **Regla única**: al guardar, cada escenario que no existe (por nombre) se crea con los valores que muestra la grilla (por defecto o editados), aunque el usuario no haya tocado la sección y aunque exista solo uno de los tres. Los existentes se actualizan solo si cambiaron.

## R10. Números en formato es-AR

- **Decision**: Nuevo módulo puro `lib/numero-es-ar.ts`: `parseNumeroEsAr(str) → number | null | "invalido"` (acepta `21.000.000`, `0,4`, `-2`, vacío → null) y `formatNumeroEsAr(n, decimales)`. Los parsers de `lib/format-energy.ts` no sirven (ignoran signo y miles, devuelven 0 en vacío).
- **Rationale**: FR-019 y edge case de formato local.

## R11. Panel y menú (UI)

- **Decision**: `DropdownMenu` (shadcn) con trigger `Button variant="outline" size="icon"` y `MoreHorizontal`; ítems con `PencilIcon`. Paneles con `Sheet side="right"` + helpers de `components/ui/sheet-ops.tsx` y `sheetContentClassName("notifications")` (ancho `sm:max-w-md`). Sección de escenarios con `Collapsible`. Tooltips con `hins-tooltip`. Formularios controlados con estado local (sin libs de formularios). Confirmación de guardado: componente propio `AvisoGuardado` (`role="status"`, se oculta a los 4 s), sin dependencia nueva de toast. Selectores de mes/año: `<select>` nativo con las clases de `Input` (no hay `Select` en `components/ui`). El botón de descargas existente (`DashboardDownloadsMenu`) no se modifica.
- **Rationale**: Principio IV; todos los primitivos ya existen.
