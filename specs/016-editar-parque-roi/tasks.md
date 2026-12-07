---
description: "Task list for 016-editar-parque-roi"
---

# Tasks: Edición de datos del parque y de ROI

**Input**: Design documents from `/specs/016-editar-parque-roi/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Incluidos. La constitución (Principio III, NON-NEGOTIABLE) exige test-first para toda lógica de transformación/validación. Tests en `tests/lib/*.test.ts` (vitest). Cada test se escribe y se ve fallar antes de implementar.

**Organization**: Por historia de usuario (spec.md): US1 Editar parque (P1), US2 Editar ROI financieros (P1), US3 Generación Año 1 (P2), US4 Escenarios (P3), US5 Foto (P3).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: paralelizable (archivo distinto, sin dependencias pendientes)
- **[Story]**: US1…US5
- Rutas relativas a la raíz del repo (proyecto Next.js único)

---

## Phase 1: Setup

**Purpose**: Contrato y tipos alineados con el backend.

- [X] T001 Regenerar `docs/openapi.json` desde `http://localhost:3000/docs-json` (backend reiniciado; verificar que aparezca `PUT /parques/{id}/foto`); si aún no aparece, dejar nota en el PR y seguir con [contracts/backend-api.md](contracts/backend-api.md)
- [X] T002 Ampliar `Parque` en `lib/api/types.ts` con `inicioOperaciones`, `potenciaAcopleKw`, `equipamiento`, `numeroMedidor`, `fotoUrl`, `montoInvertidoUsd`, `plazoProyectoAnios`, `costosOperativosAnualesUsd`, `incrementoAnualCostosPct`, `degradacionAnualPct` (tipos y nulabilidad según [data-model.md](data-model.md))
- [X] T003 Agregar en `lib/api/types.ts` los tipos `UpdateParqueDto`, `GeneracionEstimadaMes`, `RegistroGeneracion`, `CargarGeneracionEstimadaDto`, `EscenarioProyeccion`, `CrearEscenarioDto`, `ActualizarEscenarioDto`, `GuardarRoiResult` (data-model.md); correr `pnpm exec tsc --noEmit` y corregir usos de `Parque` que rompan

---

## Phase 2: Foundational (bloquea todas las historias)

**Purpose**: Permisos, parseo numérico es-AR, input con unidad, menú y wiring de encabezados.

### Tests (escribir primero, deben fallar)

- [X] T004 [P] Test `tests/lib/parque-permisos.test.ts`: `puedeEditarParque` → true para `HINS_ADMIN` y `AGC`; false para `GDD_OWNER`, `SOCIO`, `null`, `undefined`
- [X] T005 [P] Test `tests/lib/numero-es-ar.test.ts`: `parseNumeroEsAr` acepta `"21.000.000"`→21000000, `"0,4"`→0.4, `"-2"`→-2, `"1.250"`→1250, `" 18 "`→18, `""`/espacios→null, `"abc"`/`"1,2,3"`/`"1.2.3,4,5"`→`"invalido"`; `formatNumeroEsAr(21000000)`→`"21.000.000"`, `formatNumeroEsAr(0.4, 1)`→`"0,4"`, `formatNumeroEsAr(null)`→`""`

### Implementación

- [X] T006 [P] Implementar `puedeEditarParque(role)` en `lib/parque-permisos.ts` con JSDoc que cite FR-003 y la dependencia de roles del backend (research R3)
- [X] T007 [P] Implementar `parseNumeroEsAr` y `formatNumeroEsAr(n, decimales?)` en `lib/numero-es-ar.ts` (punto = miles, coma = decimal, signo opcional; usar `Intl.NumberFormat("es-AR")` para formatear)
- [X] T008 [P] Crear componente compartido `components/ui/input-con-unidad.tsx`: envuelve `Input` de `components/ui/input.tsx` con prefijo opcional (`u$s`) y sufijo opcional (`kWp`, `%`, `años`, `u$s/kWp`) en texto muted dentro del borde; props `id`, `value`, `onChange(string)`, `prefijo?`, `sufijo?`, `error?` (pone `aria-invalid` y `aria-describedby` a `${id}-error`), `inputMode="decimal"`, `disabled?`, `placeholder?`
- [X] T009 [P] Crear `components/parque-edicion/CampoFormulario.tsx`: `Label` + children + mensaje de error (`<p id={`${id}-error`} className="text-xs text-destructive">`) + ícono de info opcional con `components/ui/hins-tooltip.tsx` (prop `ayuda?: string`)
- [X] T009a [P] Crear `components/parque-edicion/AvisoGuardado.tsx` (`"use client"`): mensaje de estado fijo abajo a la derecha (`role="status"`, `aria-live="polite"`, estilos de `components/ui/alert.tsx`), props `{ mensaje: string | null; onCerrar(): void }`, se oculta solo a los 4 s; sin librería de toast (Principio V)
- [X] T010 Crear `components/parque-edicion/ParqueAccionesMenu.tsx` (`"use client"`): `DropdownMenu` con trigger `Button variant="outline" size="icon" className="size-8 shrink-0 shadow-xs"` + `MoreHorizontalIcon` (`aria-label="Acciones del parque"`), contenido `align="end"` con dos `DropdownMenuItem` con `PencilIcon`: "Editar Parque" y "Editar ROI"; estado `panel: "parque" | "roi" | null` para que solo un panel esté abierto y estado `aviso: string | null` que renderiza `AvisoGuardado`; los sheets reciben `onGuardado(mensaje)`; props `{ parque: Parque; modelo: "GDD" | "GDCV" }`; por ahora los ítems solo cambian el estado (los sheets se montan en US1/US2). NO incluir "Descargar reportes"
- [X] T011 [P] Agregar prop opcional `edicion?: { parque: Parque; puedeEditar: boolean }` a `components/gdd/GddPageHeading.tsx` y renderizar `<ParqueAccionesMenu parque={edicion.parque} modelo="GDD" />` después de `DashboardDownloadsMenu` solo si `edicion?.puedeEditar`; el `<h1>` MUST usar `edicion?.parque.nombreExterno ?? parkName` (el valor del servidor tiene prioridad sobre `useDashboardParkName`, que no se vuelve a consultar tras `router.refresh()`)
- [X] T012 [P] Igual que T011 (incluida la prioridad de `edicion.parque.nombreExterno` sobre el hook) en `components/gdcv/GdcvPageHeading.tsx` con `modelo="GDCV"`
- [X] T013 [P] En `app/gdd/performance/page.tsx` y `app/gdd/roi/page.tsx`: obtener `getCurrentRole()` de `lib/api/guards.ts` en paralelo con lo existente y pasar SIEMPRE `edicion={{ parque: context.parque, puedeEditar: puedeEditarParque(role) }}` a `GddPageHeading` (aunque no pueda editar, para que el nombre venga del servidor)
- [X] T014 [P] Igual que T013 en `app/gdcv/performance/page.tsx` y `app/gdcv/roi/page.tsx` con `GdcvPageHeading`
- [X] T015a [P] Test en `tests/lib/api/parques.test.ts`: `updateParque` hace PATCH a `/parques/{id}` con el body JSON del dto (debe fallar antes de T015)
- [X] T015 Agregar `updateParque(id, dto: UpdateParqueDto)` (PATCH `/parques/${id}`) en `lib/api/parques.ts`

**Checkpoint**: `pnpm test`, `pnpm lint`, `pnpm exec tsc --noEmit` verdes; admin ve "⋯" con dos opciones en las 4 páginas; GDD_OWNER no lo ve.

---

## Phase 3: User Story 1 - Editar los datos generales del parque (Priority: P1) 🎯 MVP

**Goal**: Panel "Editar datos del parque" con nombre, inicio (mes/año), capacidad, acople, equipamiento y N° de medidor (solo lectura); guarda solo cambios.

**Independent Test**: quickstart escenarios 1–6 y 16 (Editar Parque).

### Tests (primero, deben fallar)

- [X] T016 [P] [US1] Test `tests/lib/parque-edicion.test.ts`: `aInicioOperaciones(5, 2024)`→`"2024-05"`, `desdeInicioOperaciones("2024-05")`→`{mes:5, anio:2024}`; `parqueAFormState` formatea capacidad `1250`→`"1.250"`, acople `null`→`""`; `validarParqueForm`: nombre vacío o > 200 → error, capacidad vacía/0/negativa/"invalido" → error, acople negativo → error, acople vacío OK, equipamiento > 2000 → error; `diffParqueForm`: sin cambios → `{}`, cambia solo nombre → `{ nombreExterno }`, vacía equipamiento → `{ equipamiento: null }`, cambia mes → `{ inicioOperaciones: "YYYY-MM" }`, acople "1.020" → `{ potenciaAcopleKw: 1020 }`, nombre con espacios se recorta; `aniosDisponibles(2026)` → 2000…2031
- [X] T017 [P] [US1] Test `tests/app/actions/parque-edicion.test.ts` (seguir patrón de `tests/app/actions` existentes, mockeando `lib/api/parques` y `next/cache`): `actualizarParqueAction` llama `updateParque` con el dto, revalida `/gdd/performance`, `/gdd/roi`, `/gdcv/performance`, `/gdcv/roi`, devuelve `{ entidad }`; ante `ForbiddenError` devuelve `{ error: "No tenés permisos para modificar este parque" }`; ante `Error` devuelve su mensaje

### Implementación

- [X] T018 [US1] Implementar en `lib/parque-edicion.ts`: `ParqueFormState`, `parqueAFormState`, `validarParqueForm`, `diffParqueForm`, `aInicioOperaciones`, `desdeInicioOperaciones`, `aniosDisponibles(anioActual)`, `MESES` (`["Enero",…,"Diciembre"]`), usando `lib/numero-es-ar.ts`
- [X] T019 [US1] Crear `app/actions/parque-edicion.ts` (`"use server"`) con `actualizarParqueAction(parqueId, dto)` usando `runCrudAction` de `lib/crud-action.ts` y la lista de rutas a revalidar en una constante `RUTAS_PARQUE`; mapear `ForbiddenError` al mensaje de permisos
- [X] T020 [US1] Crear `components/parque-edicion/EditarParqueSheet.tsx` (`"use client"`): `Sheet side="right"` + `SheetContent className={sheetContentClassName("notifications")}`, header con `SheetOpsHeader`/título "Editar datos del parque" y botón "×", cuerpo `SheetOpsScroll`, pie `SheetOpsFooter` con "Cancelar" (outline) y "Guardar cambios"; campos: Nombre del parque (`Input`), Inicio de operaciones (dos `<select>` nativos con las clases de `Input`, con `Label` asociado: mes `MESES`, año `aniosDisponibles`), separador, grilla 2 columnas Capacidad instalada / Potencia de acople (`InputConUnidad sufijo="kWp"`), Equipamiento (`Input`), N° de Medidor (`Input` `readOnly` con placeholder "Ej: MED-004812"); el estado se reinicia desde `parque` cada vez que `open` pasa a true; "Guardar cambios" deshabilitado si `diff` vacío o hay errores (los errores se muestran tras el primer intento o al perder foco); al guardar: `useTransition` → `actualizarParqueAction`, spinner/disabled, éxito → cerrar + `onGuardado("Parque actualizado")` + `router.refresh()`; error → mensaje en el pie, panel abierto. Reservar en la parte superior un slot para la tarjeta de foto (se completa en US5) mostrando por ahora nombre + `ModelBadge`
- [X] T021 [US1] Montar `EditarParqueSheet` en `components/parque-edicion/ParqueAccionesMenu.tsx` con `open={panel === "parque"}`
- [ ] T022 [US1] Verificar a mano quickstart 1–6, 16 en GDD y GDCV; confirmar que el nombre nuevo se ve en el encabezado tras guardar sin recargar la página (viene de `edicion.parque.nombreExterno`, ver T011/T012)

**Checkpoint**: US1 funcional y demostrable.

---

## Phase 4: User Story 2 - Editar los supuestos financieros del ROI (Priority: P1)

**Goal**: Panel "Editar datos de ROI" con resumen, aviso en operación, monto, plazo, O&M (u$s/kWp + incremento) y degradación.

**Independent Test**: quickstart escenarios 9, 10, 16 (Editar ROI, sin generación/escenarios).

### Tests (primero)

- [X] T023 [P] [US2] Test `tests/lib/roi-edicion.test.ts` (bloque financieros): `omTotalAUsdPorKwp(22500, 1250)`→18, `omUsdPorKwpATotal(18, 1250)`→22500, redondeo 2 decimales, `kwp` 0/negativo → null; `estaEnOperacion("2024-05", "2026-12-07")`→true, `("2026-12", "2026-12-07")`→true, `("2027-01", "2026-12-07")`→false; `validarRoiForm`: monto negativo, plazo 0/101/2,5, incremento −101/1001, degradación −1/101 → error en el campo; vacíos opcionales OK; O&M con kwp 0 → error "Cargá la capacidad instalada primero"; `diffRoiParque`: sin cambios → `{}`, monto "21.000.000" → `{ montoInvertidoUsd: 21000000 }`, O&M 18 con kwp 1250 → `{ costosOperativosAnualesUsd: 22500 }`, O&M vaciado → `{ costosOperativosAnualesUsd: null }`; O&M sin cambio de texto no genera diff aunque el total redondeado difiera
- [X] T024 [P] [US2] Test en `tests/app/api/edicion-roi.test.ts` (patrón de `tests/app/api` existentes): rol `GDD_OWNER` → 403; `HINS_ADMIN` → 200 con `{ parque, generacion, escenarios }`; parque inexistente → 404; `UnauthorizedError` → 401
- [X] T025 [P] [US2] Ampliar `tests/app/actions/parque-edicion.test.ts` con `guardarRoiAction` solo con `parque`: llama `updateParque`, devuelve `{ ok: true, secciones: { parque: "ok" } }`; si falla → `{ ok: false, secciones: { parque: "<mensaje>" } }`; revalida rutas

### Implementación

- [X] T026a [P] [US2] Test `tests/lib/api/proyecciones.test.ts` (mockeando `fetch` como en `tests/lib/api/parques.test.ts`): cada función usa método y ruta de [contracts/backend-api.md](contracts/backend-api.md) (PUT `/generacion-estimada` con `{registros}`, DELETE `/{anio}/{mes}`, POST/PATCH `/escenarios`) (debe fallar antes de T026)
- [X] T026 [P] [US2] Crear `lib/api/proyecciones.ts` con `listGeneracionEstimada(parqueId)`, `cargarGeneracionEstimada(parqueId, dto)` (PUT), `borrarGeneracionMes(parqueId, anio, mes)` (DELETE), `listEscenarios(parqueId)`, `crearEscenario(parqueId, dto)` (POST), `actualizarEscenario(parqueId, id, dto)` (PATCH), todas sobre `apiFetch`
- [X] T027 [US2] Implementar en `lib/roi-edicion.ts`: `RoiFormState` (bloque financiero), `roiAFormState(parque)`, `omTotalAUsdPorKwp`, `omUsdPorKwpATotal`, `estaEnOperacion`, `validarRoiForm`, `diffRoiParque`
- [X] T028 [US2] Crear `app/api/parques/[parqueId]/edicion-roi/route.ts` (GET): rol vía `getMe()`, exige `puedeEditarParque`; `Promise.all([getParque, listGeneracionEstimada, listEscenarios])`; manejo de errores como `app/api/parques/[parqueId]/socios/[socioId]/tarifas/route.ts`
- [X] T029 [US2] Agregar `guardarRoiAction(parqueId, payload)` en `app/actions/parque-edicion.ts` (sección `parque` por ahora; estructura lista para `generacion` y `escenarios`), devuelve `GuardarRoiResult`, `redirect("/login")` ante `UnauthorizedError`, revalida `RUTAS_PARQUE` si alguna sección se guardó
- [X] T030 [US2] Crear `components/parque-edicion/EditarRoiSheet.tsx` (`"use client"`): al abrir hace `fetch(`/api/parques/${parqueId}/edicion-roi`)` con estado cargando (skeleton) / error (mensaje + reintentar); tarjeta resumen (`bg-muted` redondeada): nombre, `ModelBadge`, "Inicio: {Mes} {Año} · Potencia instalada: {kWp formateado} kWp"; aviso ámbar si `estaEnOperacion` ("Parque en operación" / "Modificar estos valores recalculará los datos financieros del parque.") con `role="status"`; fila Monto Total Invertido (`InputConUnidad prefijo="u$s"`) + Plazo del proyecto (`sufijo="años"`, `ayuda`); separador; "Costos operativos (O&M) (Opcional)" con `ayuda`, Costo anual (`sufijo="u$s/kWp"`, deshabilitado si kwp ≤ 0) + Incremento anual (`sufijo="%"`), y debajo texto muted "Equivale a u$s {valor × kWp formateado}/año con la capacidad actual" (FR-012); separador; Degradación anual (`sufijo="%"`) — dejar marcado dónde va la grilla de generación (US3) y escenarios (US4) en ese orden según el diseño; pie con Cancelar / Guardar cambios (mismas reglas de habilitación que US1); guardar → `guardarRoiAction` → éxito: cerrar + `onGuardado("Datos de ROI actualizados")` + `router.refresh()`; fallo: mostrar por sección
- [X] T031 [US2] Montar `EditarRoiSheet` en `components/parque-edicion/ParqueAccionesMenu.tsx` con `open={panel === "roi"}`
- [ ] T032 [US2] Verificar a mano quickstart 9, 10, 16; confirmar que `/gdd/roi` deja de mostrar "sin inversión" tras cargar monto

**Checkpoint**: US1 + US2 = MVP completo de edición.

---

## Phase 5: User Story 3 - Generación estimada Año 1 (Priority: P2)

**Goal**: Grilla Ene–Dic en kWh con total anual en vivo; guarda en los 12 períodos desde el inicio.

**Independent Test**: quickstart escenarios 11 y 12.

### Tests (primero)

- [X] T033 [P] [US3] Test en `tests/lib/roi-edicion.test.ts` (bloque generación): `periodosAnio1("2024-05")` → mes 5→{2024,5} … 12→{2024,12}, 1→{2025,1} … 4→{2025,4}; `periodosAnio1("2024-01")` → todo 2024; `generacionAFormState(registros, "2024-05")` toma solo los 12 períodos del Año 1 y formatea `207833`→`"207.833"`, ignora otros años; `totalAnual` suma valores válidos (vacíos = 0); `diffGeneracion`: mes nuevo → `upsert`, mes cambiado → `upsert`, mes vaciado que tenía valor → `borrar`, sin cambios → ambos vacíos; validación: negativo o "invalido" → error en ese mes
- [X] T034 [P] [US3] Ampliar `tests/app/actions/parque-edicion.test.ts`: `guardarRoiAction` con `generacion.upsert` llama `cargarGeneracionEstimada` con `{ registros }` en un solo lote; con `borrar` llama `borrarGeneracionMes` por cada uno; error en generación no impide intentar escenarios y se reporta en `secciones.generacion`

### Implementación

- [X] T035 [US3] Implementar en `lib/roi-edicion.ts`: `periodosAnio1`, `generacionAFormState`, `totalAnual`, `diffGeneracion`, validación de meses dentro de `validarRoiForm`, `MESES_CORTOS` (`Ene`…`Dic`)
- [X] T036 [US3] Implementar sección `generacion` en `guardarRoiAction` (`app/actions/parque-edicion.ts`)
- [X] T037 [P] [US3] Crear `components/parque-edicion/GeneracionAnio1Grid.tsx`: título "Generación estimada Año 1 (kWh)" + "(Opcional)", ícono info, total a la derecha ("{total formateado} kWh/año"), grilla 3 columnas × 4 filas con label de mes corto e `Input inputMode="numeric"` por mes, errores por celda; props `{ valores, errores, onChange(mes, valor) }`
- [X] T038 [US3] Integrar `GeneracionAnio1Grid` en `components/parque-edicion/EditarRoiSheet.tsx` entre O&M y Degradación anual; incluir `diffGeneracion` en el payload
- [ ] T039 [US3] Verificar a mano quickstart 11, 12 (GET `/parques/{id}/generacion-estimada` muestra períodos correctos)

---

## Phase 6: User Story 4 - Escenarios de proyección (Priority: P3)

**Goal**: Sección colapsable con resumen y tabla Optimista/Base/Conservador.

**Independent Test**: quickstart escenarios 13, 14, 15.

### Tests (primero)

- [X] T040 [P] [US4] Test en `tests/lib/roi-edicion.test.ts` (bloque escenarios): `escenariosAFormState([])` → defaults Opt 2/100, Base 0/90, Cons −2/80; con escenarios existentes (nombres con distinta capitalización, p. ej. "base") los toma; ignora escenarios con otros nombres; `resumenEscenarios` → `"Opt 2% / 100% · Base 0% / 90% · Cons -2% / 80%"`; `diffEscenarios` (regla única de research R9): cada escenario inexistente por nombre → `crear` con los valores de la grilla aunque no se editen (sin existentes → 3; existe solo "Base" → crea Optimista y Conservador); existente sin cambio → nada; existente cambiado → `actualizar` con `{id, dto}` solo con campos cambiados; validación: tarifa −101/1001, PVsyst −1/201 → error en la celda
- [X] T041 [P] [US4] Ampliar `tests/app/actions/parque-edicion.test.ts`: sección `escenarios` llama `crearEscenario` / `actualizarEscenario` por cada ítem y reporta error en `secciones.escenarios`

### Implementación

- [X] T042 [US4] Implementar en `lib/roi-edicion.ts`: `ESCENARIOS_DEFAULT`, `escenariosAFormState`, `resumenEscenarios`, `diffEscenarios`, validación de celdas en `validarRoiForm`
- [X] T043 [US4] Implementar sección `escenarios` en `guardarRoiAction` (`app/actions/parque-edicion.ts`)
- [X] T044 [P] [US4] Crear `components/parque-edicion/EscenariosSection.tsx` con `Collapsible` (`components/ui/collapsible.tsx`): trigger con borde (título "Escenarios de proyección" + "(Opcional)", resumen en segunda línea, chevron que rota, `aria-expanded`), ícono info al costado; contenido: tabla con encabezados "Escenario", "Tarifa USD/año", "Prod. PVsyst" y filas Optimista/Base/Conservador con `InputConUnidad sufijo="%"`; colapsado por defecto
- [X] T045 [US4] Integrar `EscenariosSection` en `components/parque-edicion/EditarRoiSheet.tsx` después de Degradación anual; incluir `diffEscenarios` en el payload y en el cálculo de "hay cambios" (los escenarios a crear por defecto no cuentan como cambio del usuario para habilitar el botón, pero se envían al guardar junto con los demás cambios, según la regla única de research R9)
- [ ] T046 [US4] Verificar a mano quickstart 13, 14, 15

---

## Phase 7: User Story 5 - Cambiar la foto del parque (Priority: P3)

**Goal**: Tarjeta de foto con miniatura, Cambiar, preview, validación en cliente y subida multipart.

**Independent Test**: quickstart escenarios 7 y 8.

### Tests (primero)

- [X] T047 [P] [US5] Test `tests/lib/foto-parque.test.ts`: `validarArchivoFoto({type:"image/png", size: 1000})`→null; `image/jpeg`, `image/webp` OK; `application/pdf`/`image/gif` → "Formato no permitido. Usá JPG, PNG o WebP."; size = 5 MB exacto OK; 5 MB + 1 → "La foto supera los 5 MB."; size 0 → "El archivo está vacío."; `rutaFotoParque("id", "/parques/id/foto?v=3")` → `"/api/parques/id/foto?v=3"`, `fotoUrl` null → null
- [X] T048 [P] [US5] Test `tests/app/api/parque-foto.test.ts`: PUT sin campo `foto` → 400; PDF → 400 sin llamar al backend; > 5 MB → 413 sin llamar al backend; PNG válido → reenvía `FormData` con campo `foto` y devuelve 200 con el parque; backend 403 → 403 con mensaje; GET 404 → 404; GET OK → devuelve binario con `Content-Type` del backend

### Implementación

- [X] T049 [US5] Implementar en `lib/foto-parque.ts`: `TIPOS_FOTO_PERMITIDOS`, `MAX_BYTES_FOTO = 5 * 1024 * 1024`, `validarArchivoFoto`, `rutaFotoParque(parqueId, fotoUrl)` (toma el `?v=` de `fotoUrl`)
- [X] T050a [P] [US5] Ampliar `tests/lib/api/client.test.ts`: con `body` `FormData` no se fija `Content-Type` ni se serializa a JSON; `apiFetchRaw` devuelve el `Response` con el header `Authorization`; el comportamiento JSON existente no cambia; y test en `tests/lib/api/parques.test.ts` de `uploadFotoParque` (PUT con `FormData` campo `foto`) (deben fallar antes de T050/T051)
- [X] T050 [US5] En `lib/api/client.ts` permitir `body` `FormData` (no serializar ni fijar `Content-Type`) y agregar `apiFetchRaw(path, options)` que devuelve el `Response` crudo (con token) para streams binarios; mantener comportamiento actual para JSON
- [X] T051 [US5] Agregar en `lib/api/parques.ts` `uploadFotoParque(id, archivo: File | Blob)` (PUT `/parques/${id}/foto`, `FormData` con campo `foto`) y `fetchFotoParque(id)` (usa `apiFetchRaw`)
- [X] T052 [US5] Crear `app/api/parques/[parqueId]/foto/route.ts`: `GET` proxy del binario (`Content-Type` original, `Cache-Control: private, max-age=3600`, 404 si no hay); `PUT` lee `request.formData()`, valida con `validarArchivoFoto` (400/413), reenvía con `uploadFotoParque`, mapea 401/403/404/413 → JSON `{ message }`, `revalidatePath` de `RUTAS_PARQUE` en éxito
- [X] T053 [US5] Crear `components/parque-edicion/FotoParqueField.tsx`: tarjeta `bg-muted` con miniatura 48×48 redondeada (`<img src={preview ?? rutaFotoParque(...)}>` con `alt="Foto del parque"`, fallback ícono `ImageIcon` si no hay o falla la carga; usar `<img>` plano con `// eslint-disable-next-line @next/next/no-img-element` y comentario que cite research R2: imagen autenticada y pequeña), nombre truncado + `ModelBadge`, texto "Foto cargada" / "Sin foto" / "Foto nueva sin guardar", botón "Cambiar" (`CameraIcon`) que abre `<input type="file" accept="image/jpeg,image/png,image/webp" hidden>`; valida con `validarArchivoFoto`, muestra error, genera preview con `URL.createObjectURL` (revocar al desmontar/cambiar); props `{ parqueId, nombre, modelo, fotoUrl, archivo, onArchivoChange(file|null), error }`
- [X] T054 [US5] Integrar `FotoParqueField` en `components/parque-edicion/EditarParqueSheet.tsx` (reemplaza el slot de T020); "hay cambios" incluye `archivo !== null`; al guardar: si hay archivo → `fetch PUT /api/parques/${id}/foto` con `FormData`, luego `actualizarParqueAction` si hay diff; si la foto falla, mantener panel con el mensaje y conservar el resto; si la foto se sube bien pero el PATCH falla, marcar la foto como ya guardada (`archivo = null`, miniatura nueva), informarlo en el mensaje ("La foto se guardó; falló el resto de los cambios") y reintentar solo el PATCH
- [ ] T055 [US5] Verificar a mano quickstart 7, 8 (pestaña Network: archivo inválido no genera request)

---

## Phase 8: Polish & Cross-Cutting

- [X] T056 [P] Accesibilidad (Principio IV): foco inicial en el primer campo al abrir cada sheet, Escape y clic fuera cierran, todos los inputs con `Label htmlFor`, errores con `aria-describedby`, contraste del aviso ámbar AA, navegación por teclado del menú y del collapsible en `components/parque-edicion/*`
- [ ] T057 [P] Responsive: sheets a ancho completo en móvil, contenido desplazable con pie fijo, grilla de generación legible en 360 px en `components/parque-edicion/EditarRoiSheet.tsx` y `GeneracionAnio1Grid.tsx`
- [X] T058 [P] Doble envío: botón "Guardar cambios" deshabilitado y con spinner mientras `isPending` en ambos sheets; cerrar durante guardado no descarta la respuesta
- [X] T059 Mensaje 403 unificado "No tenés permisos para modificar este parque" en actions y route handlers; documentar en el PR la dependencia de roles AGC del backend ([contracts/backend-api.md](contracts/backend-api.md)) y avisar al equipo de backend
- [X] T060 Correr `pnpm test`, `pnpm lint`, `pnpm build` y corregir
- [ ] T061 Recorrer completo [quickstart.md](quickstart.md) (1–18) con admin, AGC y GDD_OWNER en GDD y GDCV; anotar resultado del escenario 17 (AGC) según estado del backend; cronometrar SC-001 (< 30 s), SC-002 (< 3 min) y SC-007 (panel ROI < 1 s, guardar < 2 s) y dejar los tiempos en el PR

---

## Dependencies & Execution Order

### Phases

- **Setup (T001–T003)** → **Foundational (T004–T015)** → historias.
- **US1 (P1)** y **US2 (P1)**: independientes entre sí tras Foundational (ambas tocan `app/actions/parque-edicion.ts` y `ParqueAccionesMenu.tsx` → coordinar o secuenciar T019/T029 y T021/T031).
- **US3** y **US4** dependen de US2 (viven dentro de `EditarRoiSheet` y `guardarRoiAction`); US3 y US4 entre sí solo comparten archivos → secuenciales en `lib/roi-edicion.ts`, `EditarRoiSheet.tsx` y la action.
- **US5** depende de US1 (vive dentro de `EditarParqueSheet`).
- **Polish** al final.

### Dentro de cada historia

Tests (fallan) → lógica pura → capa API/action/route → componentes → integración → verificación manual.

### Grafo

```text
Setup → Foundational ─┬─ US1 ── US5
                      └─ US2 ─┬─ US3
                              └─ US4
                                   └─→ Polish
```

## Parallel Examples

**Foundational**: T004, T005 juntos; luego T006, T007, T008, T009 juntos; luego T011, T012, T013, T014 juntos.

**US1**: T016 ∥ T017 → T018 → T019 → T020 → T021.

**US2**: T023 ∥ T024 ∥ T025 ∥ T026 → T027 → T028 ∥ T029 → T030 → T031.

**US3**: T033 ∥ T034 ∥ T037 (componente aislado) → T035 → T036 → T038.

**US4**: T040 ∥ T041 ∥ T044 → T042 → T043 → T045.

**US5**: T047 ∥ T048 → T049 → T050 → T051 → T052 ∥ T053 → T054.

**Equipo**: tras Foundational, dev A: US1 → US5; dev B: US2 → US3 → US4.

## Implementation Strategy

1. **MVP**: Setup + Foundational + US1 → demo de "⋯" + Editar Parque.
2. **+US2**: supuestos financieros → ROI deja de estar vacío (P1 completo).
3. **+US3**, **+US4**: proyecciones.
4. **+US5**: foto (requiere backend reiniciado con `PUT /parques/{id}/foto`).
5. Polish.

AGC: funcional recién cuando el backend agregue `AGC` a los roles de escritura (research R3); no bloquea el desarrollo con usuario admin.
