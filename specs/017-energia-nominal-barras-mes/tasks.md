# Tasks: Energía nominal por período y barras diarias en 1M

**Input**: `/specs/017-energia-nominal-barras-mes/` (plan.md, spec.md, research.md, data-model.md, contracts/ui-contract.md, quickstart.md)

**Tests**: incluidos — la constitución (Principio III) exige test-first para lógica de transformación de datos. Los tests se escriben y fallan antes de implementar.

**Format**: `- [ ] T### [P?] [US?] Descripción con ruta`

## Phase 1: Setup

- [X] T001 Confirmar línea base: ejecutar `npm test -- energia-comparativa argentina-day-range` y `npx tsc --noEmit`; anotar fallos preexistentes para no confundirlos con regresiones (`tests/lib/energia-comparativa.test.ts`, `tests/lib/argentina-day-range.test.ts`)

## Phase 2: Foundational (bloquea US1 y US2)

- [X] T002 [P] Test: `getArgentinaMonthRangeIso("2026-12")` → `{ desde: "2026-12-01T00:00:00-03:00", hasta: "2027-01-01T00:00:00-03:00" }`; incluir febrero bisiesto y cambio de año en `tests/lib/argentina-day-range.test.ts`
- [X] T003 Implementar `getArgentinaMonthRangeIso(periodo: string)` en `lib/argentina-day-range.ts` (UTC-3 fijo, sin DST) hasta que pase T002

**Checkpoint**: rango mensual disponible para el loader de US2.

## Phase 3: User Story 1 — Generación del día por hora, campana (P1) 🎯 MVP

**Goal**: pestaña DIA con energía nominal por hora para ambas series.

**Independent Test**: día con registros DIMMs (deltas) y FusionSolar (acumulado) → cada punto es la energía de esa hora; suma = total del día; sin negativos.

### Tests (escribir primero, deben fallar)

- [X] T004 [P] [US1] Test DIMMs: registros 08:15=1000 Wh, 08:30=1500 Wh, 09:00=2000 Wh → `08:00=2.5`, `09:00=2.0` (no acumulado); delta `null` cuenta como 0 en `tests/lib/energia-comparativa.test.ts`
- [X] T005 [P] [US1] Test FusionSolar: acumulados 08:00=3, 09:00=7, 10:00=12 → `3, 4, 5`; primera hora = su acumulado en `tests/lib/energia-comparativa.test.ts`
- [X] T006 [P] [US1] Test casos borde FusionSolar: acumulado decreciente → 0 (nunca negativo); hueco horario (08→11) → el delta de 11 abarca el hueco sin crear horas inventadas; fuente sin registros → `null` en toda la serie en `tests/lib/energia-comparativa.test.ts`
- [X] T007 [P] [US1] Test de totales: suma de horas DIMMs = Σ Wh/1000; suma de deltas FusionSolar = último acumulado, en `tests/lib/energia-comparativa.test.ts`
- [X] T008 [US1] Actualizar los tests existentes de `buildComparativaGeneracionDiaria` que asumían acumulado, en `tests/lib/energia-comparativa.test.ts`

### Implementación

- [X] T009 [US1] En `lib/energia-comparativa.ts`, `buildComparativaGeneracionDiaria`: DIMMs suma solo registros con `hourOf(r) === hour` (Wh→kWh); FusionSolar toma el acumulado de la hora (último registro ≤ hora, como hoy) y emite `max(0, acum − acumPrevioConDato)`; actualizar el docstring (nominal, no acumulado)
- [X] T010 [US1] En `components/charts/DailyEnergyComparativeChart.tsx`: ajustar docstring y tooltip a "energía de la hora"; mantener `YAxis` oculto con dominio `[0, máx*1.15]` (ahora sobre valores nominales, FR-012); sin cambiar el estilo de series
- [X] T011 [US1] En `components/charts/DailyEnergyTotalsBlock.tsx`: actualizar comentarios obsoletos ("Y = energiaDiaKwh acumulado"); verificar que el recorte de horas futuras del día en curso sigue funcionando y que "Acumulado histórico" sigue leyendo `energiaTotalKwh` (FR-009)
- [X] T012 [US1] Verificar T004–T008 en verde (hecho). Pendiente revisión visual de DIA en `npm run dev` (quickstart §3)

**Checkpoint**: DIA muestra campana; US1 entregable por sí sola.

## Phase 4: User Story 2 — Mes con barras por día (P1)

**Goal**: pestaña 1M con dos barras agrupadas por día (Medidor principal y FusionSolar).

**Independent Test**: mes con registros → una fila por día; días sin dato sin barra; suma ≈ total mensual.

### Tests (escribir primero, deben fallar)

- [X] T013 [P] [US2] Test agregación DIMMs por día en hora Argentina: registro 2026-12-01T23:50-03:00 cae el día 1; 2026-12-02T00:10-03:00 el día 2; Wh→kWh; día sin registros → `null` en `tests/lib/energia-comparativa.test.ts`
- [X] T014 [P] [US2] Test `buildComparativaGeneracionMensualDiaria`: mes de 31 y 28/29 días; mes en curso se corta en hoy; FusionSolar desde `RegistroEnergiaDiario` (`fecha`→día); día con `energiaDiaKwh=0` ≠ día sin registro (0 vs `null`); `dimms=null` o `huawei=null` (fuente caída) no rompe la otra serie en `tests/lib/energia-comparativa.test.ts`
- [X] T015 [P] [US2] Test de totales: Σ barras FusionSolar = `getMonthlyGenerationTotal`; Σ barras DIMMs = Σ Wh/1000 de los registros, en `tests/lib/energia-comparativa.test.ts`

### Implementación

- [X] T016 [US2] Tipo `ComparativaGeneracionDiaMesPunto` y función pura `buildComparativaGeneracionMensualDiaria(periodo, hoy, dimms, huaweiDiario)` en `lib/energia-comparativa.ts` (contrato en `contracts/ui-contract.md`; reutilizar el cálculo de día Argentina de `hourOf`)
- [X] T017 [US2] Loader aislado `loadRegistrosDimmsMesDetalle(parqueId, periodo)` en `app/gdd/performance/page.tsx`: usa `getArgentinaMonthRangeIso` + `listRegistrosMedidorPrincipal`; devuelve `[]` sin medidor, `null` ante error, `redirect("/login")` ante `UnauthorizedError`; agregarlo al `Promise.all` existente
- [X] T018 [US2] Pasar la prop nueva `registrosDimmsMesDetalle: RegistroMedidorPrincipal[] | null` a `GddPerformanceView` en `app/gdd/performance/page.tsx` y declararla en `ParkPerformanceViewProps` en `components/gdd/ParkPerformanceView.tsx`
- [X] T019 [US2] En `components/gdd/ParkPerformanceView.tsx`, `comparativeChartData`: para `period === "1m"` devolver las filas de `buildComparativaGeneracionMensualDiaria(periodoActual, today, registrosDimmsMesDetalle, registrosEnergiaDiaria)` (`label` = día) en lugar de la fila única del mes; mostrar el aviso existente si el medidor principal no está disponible
- [X] T020 [US2] En `components/charts/ParkEnergyBarChart.tsx` (variante `comparative`): etiqueta del eje X y tooltip por día (no por mes; revisar `formatChartPeriodTooltipLabel` y `getChartBarDensity` con 28–31 filas), `null` = sin barra y `0` = barra de alto cero (FR-007), tooltip con kWh de cada serie disponible (FR-008); 6M/1A/TODO sin cambios visibles
- [X] T021 [US2] Verificar T013–T015 en verde (hecho). Pendiente en entorno con datos reales: revisión visual de 1M con datos reales (quickstart §3); confirmar que la consulta del mes no se trunca (quickstart §4, research D4) y, si se trunca, partir la ventana por semanas en el loader de T017

**Checkpoint**: 1M muestra barras diarias; US1 y US2 funcionan juntas.

### Selector de mes en 1M (FR-013, FR-014)

- [X] T027 [P] [US2] Tests de helpers `toPeriodoKey`, `formatChartMonthPicker`, `addCalendarMonths`, `isSameCalendarMonth` en `tests/lib/chart-month-format.test.ts`; implementarlos en `lib/chart-day-format.ts`
- [X] T028 [P] [US2] Test y Route Handler `GET /api/parques/[parqueId]/energia-mes?periodo=YYYY-MM` (400 si formato inválido, fuentes aisladas, 401) en `tests/app/api/parques/energia-mes.test.ts` y `app/api/parques/[parqueId]/energia-mes/route.ts`
- [X] T029 [US2] Componente `components/charts/MonthlyEnergyBlock.tsx`: DatePicker de mes + flechas (siguiente deshabilitada en el mes en curso), mes en curso con datos del servidor, otros meses por fetch, estados de carga/error/vacío, totales por serie
- [X] T030 [US2] Integrar `MonthlyEnergyBlock` en `components/gdd/ParkPerformanceView.tsx` y `components/gdcv/GdcvPerformanceView.tsx` (reemplaza la fila única de 1M)
- [ ] T031 [US2] Verificación visual: cambiar de mes con selector y flechas, mes sin datos, mes en curso, cambio rápido de mes (quickstart §3)

## Phase 5: User Story 3 — Conservar el resto de la experiencia (P2)

**Goal**: sin regresiones en selector, navegación, leyenda, resumen y pestañas 6M/1A/TODO.

**Independent Test**: recorrer todas las pestañas y la navegación por fecha.

- [ ] T022 [US3] Revisar manualmente 6M/1A/TODO (mismo resultado que antes de la rama), selector de rangos, navegación anterior/siguiente y DatePicker en DIA, leyenda "Medidor principal / FusionSolar", "Ingreso" y "Acumulado histórico" (quickstart §3)
- [ ] T023 [US3] Verificar estados de error/vacío: DIA sin registros ("Sin registros de energía para este día."), 1M sin datos ("Sin registros de energía para este período."), fallo de una sola fuente (la otra serie se sigue mostrando) en `components/gdd/ParkPerformanceView.tsx`

## Phase 6: Polish

- [X] T024 [P] Ejecutar `npm test`, `npm run lint` y `npx tsc --noEmit`; corregir lo atribuible a esta rama
- [X] T025 [P] Accesibilidad del gráfico de barras diario: `aria-label`/descripción y contraste de las dos series (Principio IV) en `components/charts/ParkEnergyBarChart.tsx`
- [X] T026 Recorrer `quickstart.md` completo y actualizar docstrings obsoletos que mencionan "acumulado" en los archivos tocados

## Dependencies & Execution Order

- Phase 1 → Phase 2 → US1 y US2 (independientes entre sí; ambas dependen solo de Phase 2 si usan el rango mensual; US1 no lo necesita y puede empezar tras Phase 1).
- US3 y Polish después de US1 + US2.
- Dentro de cada historia: tests (fallan) → lógica en `lib/` → página/vista → componente de gráfico → verificación.
- Mismo archivo, secuencial: T004–T008, T013–T015 y T009/T016 comparten `energia-comparativa(.test).ts`; T017/T018 comparten `page.tsx`; T018/T019 comparten `ParkPerformanceView.tsx`.

## Parallel Examples

- Tras T001: T002 y T004–T007 (archivos de test distintos o casos independientes; se pueden escribir en paralelo antes de que corra cualquier implementación).
- US1 y US2 pueden avanzarse en paralelo por personas distintas, coordinando `lib/energia-comparativa.ts`.
- Polish: T024 y T025.

## Implementation Strategy

- **MVP = US1** (campana en DIA): entrega el pedido principal del cliente sin tocar la page ni el backend.
- Luego US2 (barras diarias en 1M), que añade la consulta extra del medidor principal.
- Finalmente US3 + Polish para validar no regresión.
