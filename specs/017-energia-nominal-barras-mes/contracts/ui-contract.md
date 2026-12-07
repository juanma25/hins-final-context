# Contrato de UI / props

Sin endpoints nuevos ni cambios de API. Contratos internos:

## `buildComparativaGeneracionDiaria(dimms, huawei) → ComparativaGeneracionDiariaPunto[]`
Misma firma. Salida nominal por hora (ver data-model). Ejemplo: DIMMs 08:15=1000 Wh, 08:30=1500 Wh, 09:00=2000 Wh → `08:00 = 2.5 kWh`, `09:00 = 2.0 kWh` (antes: 2.5 y 4.5).

## `buildComparativaGeneracionMensualDiaria(periodo, hoy, dimms, huaweiDiario) → ComparativaGeneracionDiaMesPunto[]` (nuevo, puro)
- `dimms`: `RegistroMedidorPrincipal[] | null` (null = fuente caída, `[]` = sin medidor/sin registros).
- `huaweiDiario`: `RegistroEnergiaDiario[] | null`.
- Devuelve una fila por día del mes (hasta `hoy` si es el mes en curso).

## `getArgentinaMonthRangeIso(periodo "YYYY-MM") → { desde, hasta }`
Ventana `[día 1 00:00-03:00, día 1 mes siguiente 00:00-03:00)`.

## `ParkPerformanceView` — prop nueva
`registrosDimmsMesActualDetalle: RegistroMedidorPrincipal[] | null` (nombre final a definir en tasks) — cargada en `app/gdd/performance/page.tsx`, aislada por try/catch.

## Presentación
- DIA: leyenda/tooltip "energía de la hora" (kWh) por serie; eje Y desde 0 al máximo nominal.
- 1M: `ParkEnergyBarChart variant="comparative"`, una fila por día; tooltip muestra el día y kWh de cada serie; null → sin barra.
