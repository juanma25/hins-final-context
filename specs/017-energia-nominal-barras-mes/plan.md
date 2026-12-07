# Implementation Plan: Energía nominal por período y barras diarias en 1M

**Branch**: `017-energia-nominal-barras-mes` | **Date**: 2026-12-07 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/017-energia-nominal-barras-mes/spec.md`

## Summary

El gráfico "Energía Generada del Parque" (detalle de parque GDD) debe mostrar valores nominales:
- **DIA**: energía por hora (campana). El medidor principal ya llega como deltas por intervalo, y hoy el código los acumula; se deja de acumular. FusionSolar llega como acumulado del día, y se pasa a delta entre horas consecutivas.
- **1M**: dos barras por día (medidor principal + FusionSolar) en lugar de una barra del mes. FusionSolar sale de los registros diarios del mes que la página ya carga. El medidor principal se agrega por día a partir de sus registros crudos del mes (nuevo loader server-side).

Se reutilizan `DailyEnergyComparativeChart` (DIA) y `ParkEnergyBarChart variant="comparative"` (1M). 6M/1A/TODO no cambian.

## Technical Context

**Language/Version**: TypeScript (strict), Next.js App Router, React

**Primary Dependencies**: recharts (ya en uso), shadcn/Radix; sin dependencias nuevas

**Storage**: N/A (lectura de la API HINS existente)

**Testing**: Vitest (`tests/lib/...`), test-first para la lógica de transformación

**Target Platform**: Web (dashboard)

**Project Type**: web-app (Next.js)

**Performance Goals**: 1M carga con la página (una consulta extra de registros del mes del medidor principal, en paralelo con las existentes)

**Constraints**: aislamiento de fallos (una fuente caída no tumba la página); horas/días en America/Argentina/Buenos_Aires (UTC-3 fijo)

**Scale/Scope**: ~31 días × ~96 registros de 15 min por mes (≈3000 filas máx.) por parque; 3 archivos de lógica, 2 de UI, 1 página

## Constitution Check

| Principio | Estado |
|---|---|
| I. Type Safety | OK: tipos nuevos explícitos, sin `any` |
| II. Server/Client boundary | OK: la consulta del medidor del mes se hace en la page (Server Component) y viaja como prop; el DIA conserva su Route Handler |
| III. Test-First | OK: las funciones puras (delta horario, agregación diaria) se testean antes de implementar |
| IV. UI consistente | OK: se reutilizan componentes y tokens de chart existentes |
| V. Simplicidad | OK: sin dependencias, sin abstracciones nuevas; se extienden `lib/energia-comparativa.ts` y el loader existente |

Re-evaluación post-diseño: sin violaciones.

## Project Structure

### Documentation (this feature)

```text
specs/017-energia-nominal-barras-mes/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/ui-contract.md
└── tasks.md   # /speckit-tasks
```

### Source Code (repository root)

```text
lib/energia-comparativa.ts                 # MOD: DIA nominal; nuevo buildComparativaGeneracionMensualDiaria
lib/argentina-day-range.ts                 # MOD: rango del mes (desde/hasta) en hora Argentina
app/gdd/performance/page.tsx               # MOD: loader registros DIMMs del mes → prop
components/gdd/GddPerformanceView.tsx      # sin cambios (alias de ParkPerformanceView)
components/gdd/ParkPerformanceView.tsx     # MOD: 1M usa filas diarias
components/charts/DailyEnergyComparativeChart.tsx  # MOD: textos/tooltip "en la hora"
components/charts/ParkEnergyBarChart.tsx   # MOD: variante comparativa con eje diario y tooltip por día
tests/lib/energia-comparativa.test.ts      # MOD: casos nominales
tests/lib/argentina-day-range.test.ts      # NEW/MOD: rango del mes
```

**Structure Decision**: cambios aditivos sobre la estructura existente; sin directorios nuevos en código.

## Complexity Tracking

Sin violaciones que justificar.
