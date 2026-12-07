import type {
  ConsolidadoMedidorPrincipal,
  RegistroEnergiaDia,
  RegistroEnergiaDiario,
  RegistroEnergiaMensual,
  RegistroMedidorPrincipal,
} from "@/lib/api/types"
import { formatPeriodoLabel } from "@/lib/format-periodo"

/** Estado de la consulta DIMMs para el período actual — ver app/gdcv/performance/page.tsx. */
export type RegistroDimmsMesActual =
  | { status: "ok"; registro: ConsolidadoMedidorPrincipal }
  | { status: "sin-medidor" }
  | { status: "error" }

export interface RegistroDimmsPorPeriodo {
  periodo: string
  dato: ConsolidadoMedidorPrincipal | null
}

/**
 * Punto de comparación DIMMs (principal) vs Huawei (secundario) para un mismo
 * período — null en cualquiera de los dos campos significa "sin dato para ese
 * período en esa fuente", nunca un valor inventado/interpolado (FR-010).
 */
export interface ComparativaGeneracionPunto {
  periodo: string
  label: string
  dimmsKwh: number | null
  huaweiKwh: number | null
}

/** Punto de comparación para el período actualmente consultado (card KPI). */
export function buildComparativaGeneracionMesActual(
  periodo: string,
  dimms: ConsolidadoMedidorPrincipal | null,
  huawei: RegistroEnergiaMensual | null
): ComparativaGeneracionPunto {
  return {
    periodo,
    label: formatPeriodoLabel(periodo),
    dimmsKwh: dimms?.energiaActivaExportadaKwh ?? null,
    huaweiKwh: huawei?.energiaMesKwh ?? null,
  }
}

/**
 * Serie comparativa multi-mes para el gráfico de rango (6M/1A), alineando por
 * `periodo` los consolidados DIMMs (uno por mes consultado) con la serie
 * mensual de Huawei ya existente.
 */
export function buildComparativaGeneracionSeries(
  dimmsPorPeriodo: { periodo: string; dato: ConsolidadoMedidorPrincipal | null }[],
  huawei: RegistroEnergiaMensual[]
): ComparativaGeneracionPunto[] {
  const dimmsByPeriodo = new Map(dimmsPorPeriodo.map(({ periodo, dato }) => [periodo, dato]))
  const huaweiByPeriodo = new Map(huawei.map((r) => [r.periodo, r]))

  const periodos = [...new Set([...dimmsByPeriodo.keys(), ...huaweiByPeriodo.keys()])].sort(
    (a, b) => a.localeCompare(b)
  )

  return periodos.map((periodo) => ({
    periodo,
    label: formatPeriodoLabel(periodo),
    dimmsKwh: dimmsByPeriodo.get(periodo)?.energiaActivaExportadaKwh ?? null,
    huaweiKwh: huaweiByPeriodo.get(periodo)?.energiaMesKwh ?? null,
  }))
}

/**
 * Hora del día en Argentina (UTC-3 fijo, sin DST) para un timestamp ISO
 * 8601, sea cual sea su offset original (DIMMs trae `-03:00` explícito,
 * Huawei trae `Z`/UTC) — parsea a instante UTC real y resta 3hs, en vez de
 * leer los dígitos crudos del string o depender de `Date#getHours()`
 * (que usa la zona horaria del runtime, no necesariamente Argentina).
 */
function hourOf(iso: string): number {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return Number.NaN
  return (date.getUTCHours() + 24 - 3) % 24
}

export interface ComparativaGeneracionDiariaPunto {
  label: string
  dimmsKwh: number | null
  huaweiKwh: number | null
}

/**
 * Serie comparativa por hora para el gráfico 1D — valores NOMINALES (energía
 * generada en cada hora, no acumulado del día; specs/017-energia-nominal-barras-mes).
 * - Medidor principal (DIMMs): cada registro ya es el delta de su intervalo;
 *   la hora suma solo los registros de esa hora (Wh→kWh).
 * - Huawei (FusionSolar): su campo es acumulado del día; la hora es la
 *   diferencia con el último acumulado conocido de una hora anterior (la
 *   primera hora es su propio acumulado). Nunca negativo: si el acumulado
 *   baja (reinicio/corrección) la hora vale 0.
 * Un punto solo por cada hora con al menos un registro en alguna de las dos
 * fuentes — no se fabrica una grilla de 24 horas ni se interpola (FR-010):
 * ante un hueco, el delta de la hora siguiente abarca el hueco. `null` en un
 * campo significa "esa fuente no tiene datos para ese punto"; un registro con
 * delta `null` cuenta como 0.
 */
export function buildComparativaGeneracionDiaria(
  dimmsRegistros: RegistroMedidorPrincipal[],
  huaweiRegistros: RegistroEnergiaDia[]
): ComparativaGeneracionDiariaPunto[] {
  const huaweiSorted = [...huaweiRegistros].sort((a, b) => a.capturadoEn.localeCompare(b.capturadoEn))

  const hours = [
    ...new Set([
      ...dimmsRegistros.map((r) => hourOf(r.fechaHora)),
      ...huaweiSorted.map((r) => hourOf(r.capturadoEn)),
    ]),
  ]
    .filter((h) => !Number.isNaN(h))
    .sort((a, b) => a - b)

  let previousHuaweiCumulative = 0

  return hours.map((hour) => {
    const dimmsKwh =
      dimmsRegistros.length === 0
        ? null
        : dimmsRegistros
            .filter((r) => hourOf(r.fechaHora) === hour)
            .reduce((sum, r) => sum + (r.energiaActivaExportadaWh ?? 0), 0) / 1000

    const huaweiUpToHour = huaweiSorted.filter((r) => hourOf(r.capturadoEn) <= hour)
    const huaweiCumulative = huaweiUpToHour.length === 0 ? null : (huaweiUpToHour.at(-1)?.energiaDiaKwh ?? null)

    let huaweiKwh: number | null = null
    if (huaweiCumulative !== null) {
      huaweiKwh = Math.max(0, huaweiCumulative - previousHuaweiCumulative)
      previousHuaweiCumulative = huaweiCumulative
    }

    return {
      label: `${String(hour).padStart(2, "0")}:00`,
      dimmsKwh,
      huaweiKwh,
    }
  })
}

/** Fila por día de 1M — specs/017: dos barras agrupadas (medidor principal y FusionSolar). */
export interface ComparativaGeneracionDiaMesPunto {
  /** Número de día sin ceros a la izquierda ("1".."31") — eje X. */
  label: string
  /** YYYY-MM-DD. */
  fecha: string
  /** `null` = sin registros ese día en la fuente; `0` = generación cero real. */
  dimmsKwh: number | null
  huaweiKwh: number | null
}

/** Día calendario en Argentina (UTC-3 fijo) de un timestamp ISO — YYYY-MM-DD, o null si es inválido. */
function argentinaDayOf(iso: string): string | null {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return new Date(date.getTime() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

function daysInPeriodo(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

/**
 * Serie por día del mes para 1M. Una fila por día calendario (hasta `hoy` si
 * es el mes en curso). Medidor principal: suma de los deltas de sus registros
 * de ese día en hora Argentina (Wh→kWh); FusionSolar: `energiaDiaKwh` del
 * registro diario de esa `fecha`. `null` de una fuente (falló) o `[]` (sin
 * medidor) deja esa serie en `null` sin afectar a la otra; los registros
 * fuera del mes se ignoran.
 */
export function buildComparativaGeneracionMensualDiaria(
  periodo: string,
  hoy: Date,
  dimmsRegistros: RegistroMedidorPrincipal[] | null,
  huaweiDiario: RegistroEnergiaDiario[] | null
): ComparativaGeneracionDiaMesPunto[] {
  const [year, month] = periodo.split("-").map(Number)
  const isCurrentMonth = hoy.getFullYear() === year && hoy.getMonth() + 1 === month
  const lastDay = isCurrentMonth ? Math.min(hoy.getDate(), daysInPeriodo(year, month)) : daysInPeriodo(year, month)

  const dimmsWhByDay = new Map<string, number>()
  for (const registro of dimmsRegistros ?? []) {
    const day = argentinaDayOf(registro.fechaHora)
    if (!day) continue
    dimmsWhByDay.set(day, (dimmsWhByDay.get(day) ?? 0) + (registro.energiaActivaExportadaWh ?? 0))
  }

  const huaweiByDay = new Map<string, number | null>()
  for (const registro of huaweiDiario ?? []) {
    huaweiByDay.set(registro.fecha.slice(0, 10), registro.energiaDiaKwh)
  }

  return Array.from({ length: lastDay }, (_, index) => {
    const day = index + 1
    const fecha = `${periodo}-${String(day).padStart(2, "0")}`
    const dimmsWh = dimmsWhByDay.get(fecha)
    return {
      label: String(day),
      fecha,
      dimmsKwh: dimmsWh === undefined ? null : dimmsWh / 1000,
      huaweiKwh: huaweiByDay.get(fecha) ?? null,
    }
  })
}

/** Filas listas para `ParkEnergyBarChart` `variant="comparative"` (mismo `label`/`dimmsKwh`/`huaweiKwh`). */
export function getComparativaGeneracionChartRows(
  dimmsPorPeriodo: { periodo: string; dato: ConsolidadoMedidorPrincipal | null }[],
  huawei: RegistroEnergiaMensual[]
): { label: string; dimmsKwh: number | null; huaweiKwh: number | null }[] {
  return buildComparativaGeneracionSeries(dimmsPorPeriodo, huawei).map(({ label, dimmsKwh, huaweiKwh }) => ({
    label,
    dimmsKwh,
    huaweiKwh,
  }))
}
