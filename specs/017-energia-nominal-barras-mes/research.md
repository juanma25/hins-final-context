# Research: Energía nominal por período y barras diarias en 1M

## D1 — DIA, medidor principal
- **Hallazgo**: `RegistroMedidorPrincipal.energiaActivaExportadaWh` es el delta del intervalo (confirmado en `lib/api/medidor-principal.ts`). `buildComparativaGeneracionDiaria` los suma con `hourOf(r) <= hour`, y eso genera el acumulado.
- **Decisión**: sumar solo los registros con `hourOf(r) === hour` (Wh→kWh). Un registro con delta `null` cuenta como 0, igual que hoy.
- **Alternativas**: restar acumulados (innecesario, el dato ya es nominal).

## D2 — DIA, FusionSolar
- **Hallazgo**: `energiaDiaKwh` es acumulado del día a la captura (último registro ≤ hora).
- **Decisión**: acumulado por hora = último registro de esa hora (como hoy); nominal = `max(0, acum(h) − acum(hora anterior con dato))`. La primera hora con dato usa su acumulado. Si el acumulado baja (reinicio o corrección), el intervalo da 0, nunca negativo (FR-003).
- **Horas sin dato**: se mantiene el criterio vigente: un punto solo por hora con registro en alguna fuente, sin interpolar. El delta de una hora posterior a un hueco abarca el hueco (no se inventa reparto).
- **Alternativas**: repartir el delta del hueco entre las horas faltantes (rechazado: inventa datos, viola FR-004).

## D3 — 1M, fuente FusionSolar
- **Decisión**: reutilizar `registrosEnergiaDiaria` (`GET /parques/{id}/energia?periodo=YYYY-MM`), ya cargado por la page para el KPI "Generada en [mes]". Cada `RegistroEnergiaDiario` trae `fecha` y `energiaDiaKwh`. Sin pedido nuevo.

## D4 — 1M, fuente medidor principal
- **Hallazgo**: solo hay consolidado por mes y registros crudos en ventana (`listRegistrosMedidorPrincipal(parqueId, desde, hasta)`). No hay endpoint diario consolidado.
- **Decisión**: una sola llamada con la ventana del mes `[día 1 00:00 −03:00, día 1 del mes siguiente 00:00 −03:00)`, agregada por día Argentina en una función pura (suma de Wh/1000). Loader aislado en la page (falla → `null`, no tumba nada; 404/sin medidor → `[]`).
- **Alternativas**: 31 llamadas al consolidado diario (inexistente; rechazado); reutilizar la ruta `energia-dia` por día (31 requests; rechazado).
- **Riesgo**: volumen (~3000 filas/mes) y posible paginación o límite del endpoint → verificar en `quickstart.md` contra datos reales; si hay límite, partir la ventana por semanas (decisión diferible a implementación).

## D5 — Alcance temporal de 1M
- 1M muestra el mes calendario actual, igual que hoy (sin navegación de mes). La navegación por fecha aplica a DIA. Fuera de alcance navegar meses.

## D6 — Componente de barras
- `ParkEnergyBarChart variant="comparative"` ya agrupa dos barras por fila (`dimmsKwh`/`huaweiKwh`). Se alimenta con filas diarias (`label` = día). Verificar: formato de etiqueta/tooltip pensado para meses (`formatChartPeriodTooltipLabel`), densidad de 28–31 barras (`getChartBarDensity`) y distinguir "sin dato" (null, sin barra) de cero (barra de alto 0) (FR-007).

## D7 — Totales (FR-011)
- DIA: suma de horas DIMMs = total del día por construcción. FusionSolar: suma de deltas = último acumulado (si no hubo decrementos).
- 1M: suma de barras FusionSolar = `getMonthlyGenerationTotal`; DIMMs ≈ consolidado del mes (misma fuente, tolerancia <1%).
