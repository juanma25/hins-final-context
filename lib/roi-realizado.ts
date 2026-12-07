import type { ROIDataPoint } from "@/data/gdd-roi-mock"
import type { MotivoTir, RoiRealizado, TirRoi } from "@/lib/api/types"
import { formatPeriodoLabel } from "@/lib/format-periodo"
import { parseMonto } from "@/lib/ingresos-kpis"

const toNumberOrNull = (v: string | null): number | null => (v === null ? null : parseMonto(v))

const MOTIVOS_TIR: Record<MotivoTir, string> = {
  SIN_INVERSION: "Falta cargar la inversión del parque",
  SIN_PLAZO: "Falta cargar el plazo del proyecto",
  SIN_INGRESOS: "Todavía no hay ingresos reales",
  SIN_GENERACION_ESTIMADA: "Falta la generación estimada del parque",
  SIN_TARIFA_BASE: "Falta una tarifa base para proyectar",
  SIN_RAIZ: "El resultado queda fuera del rango calculable",
  SOLO_PARQUE: "Solo se calcula para el parque, no por socio",
}

/** Texto en español del motivo por el que no hay TIR; null si no hay motivo. */
export function motivoTirTexto(motivo: MotivoTir | null): string | null {
  return motivo === null ? null : MOTIVOS_TIR[motivo]
}

/** TIR anual en % con formato es-AR — ej. 14,52 %. */
export function formatTirPct(valorPct: number): string {
  return `${valorPct.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`
}

/** TIR lista para mostrar: `valor` si se pudo calcular, si no `motivo` (puede ser null si el backend no informó). */
export interface TirView {
  valor: string | null
  motivo: string | null
}

function buildTirView(tir: TirRoi | undefined): TirView {
  if (!tir || tir.valorPct === null) return { valor: null, motivo: motivoTirTexto(tir?.motivo ?? null) }
  return { valor: formatTirPct(tir.valorPct), motivo: null }
}

export interface RoiRealizadoView {
  hayDatos: boolean
  sinInversionMeta: boolean
  totalInvertidoUsd: number | null
  recuperadoUsd: number
  /** Σ ingresos ARS de todos los meses: no requiere conversión, así que incluye los meses sin tipo de cambio. */
  recuperadoArs: number
  pendienteUsd: number | null
  porcentaje: number | null
  /** Tipo de cambio REAL del último mes que lo tiene; null si ninguno. */
  tipoCambioActual: number | null
  mesesSinTipoCambio: string[]
  /** TIR anual realizada (ingresos reales en USD desde la puesta en marcha). */
  tirRealizada: TirView
  /** TIR anual proyectada a lo largo del plazo del proyecto. */
  tirProyectada: TirView
  timeline: { inicio: string; hoy: string; anios: string; pct: number | null }
}

const round1 = (n: number) => Math.round(n * 10) / 10

/**
 * Monto invertido a usar: el cargado en el parque (spec 016) tiene prioridad; si no hay, la meta
 * del último registro de ROI del backend. `usaBackend` indica que ambos coinciden y, por lo tanto,
 * porcentaje y pendiente del backend siguen siendo válidos.
 */
function resolverInversion(roi: RoiRealizado, montoParqueUsd: number | null | undefined) {
  const meta = roi.inversionMeta?.valor ?? null
  const total = typeof montoParqueUsd === "number" && montoParqueUsd > 0 ? montoParqueUsd : meta
  return { total, usaBackend: total !== null && total === meta }
}

/**
 * KPIs de ROI realizado: el acumulado lo calcula el backend. El monto invertido sale del parque
 * (si está cargado); con otro monto que el del backend, pendiente y porcentaje se recalculan acá.
 */
export function buildRoiRealizadoView(roi: RoiRealizado, montoParqueUsd?: number | null): RoiRealizadoView {
  const { meses, resumen } = roi
  const { total, usaBackend } = resolverInversion(roi, montoParqueUsd)
  const recuperadoUsd = parseMonto(resumen.acumuladoUsd)
  const porcentaje = usaBackend ? resumen.porcentajeRecuperado : total ? round1((recuperadoUsd / total) * 100) : null
  const pendienteUsd = usaBackend ? toNumberOrNull(resumen.pendienteUsd) : total ? Math.max(total - recuperadoUsd, 0) : null
  const ultimo = meses[meses.length - 1]
  const ultimoConTc = [...meses].reverse().find((m) => m.tipoCambio !== null)

  return {
    hayDatos: meses.length > 0,
    sinInversionMeta: total === null,
    totalInvertidoUsd: total,
    recuperadoUsd,
    recuperadoArs: meses.reduce((sum, m) => sum + parseMonto(m.ingresoArs), 0),
    pendienteUsd,
    porcentaje,
    tipoCambioActual: ultimoConTc?.tipoCambio?.valor ?? null,
    mesesSinTipoCambio: resumen.mesesSinTipoCambio,
    tirRealizada: buildTirView(roi.financiero?.tirRealizada),
    tirProyectada: buildTirView(roi.financiero?.tirProyectada),
    timeline: {
      inicio: formatPeriodoLabel(roi.fechaPuestaEnMarcha.slice(0, 7)),
      hoy: ultimo ? formatPeriodoLabel(ultimo.periodo) : "—",
      anios: resumen.aniosTranscurridos.toFixed(1),
      pct: porcentaje,
    },
  }
}

export interface RoiHistoricoRow {
  periodo: string
  /** null cuando el mes no tiene tipo de cambio (no se estima). */
  capRecuperadoUsd: number | null
  capRecuperadoArs: number
  acumuladoUsd: number
  /** Suma corrida de ingresos ARS del mes (sin conversión). */
  acumuladoArs: number
  porcentaje: number | null
  tipoCambioFaltante: boolean
}

/**
 * Filas de la tabla Histórico, del mes más reciente al más antiguo. Con `montoParqueUsd` distinto
 * de la meta del backend, el porcentaje por mes se recalcula contra ese monto.
 */
export function buildHistoricoRealRows(roi: RoiRealizado, montoParqueUsd?: number | null): RoiHistoricoRow[] {
  const { total, usaBackend } = resolverInversion(roi, montoParqueUsd)
  const porcentajeDe = (m: RoiRealizado["meses"][number]): number | null =>
    usaBackend || montoParqueUsd === undefined
      ? m.porcentajeRecuperado
      : total
        ? round1((parseMonto(m.acumuladoUsd) / total) * 100)
        : null
  let corridoArs = 0
  const asc = roi.meses.map((m) => {
    const ars = parseMonto(m.ingresoArs)
    corridoArs += ars
    return {
      periodo: formatPeriodoLabel(m.periodo),
      capRecuperadoUsd: toNumberOrNull(m.ingresoUsd),
      capRecuperadoArs: ars,
      acumuladoUsd: parseMonto(m.acumuladoUsd),
      acumuladoArs: corridoArs,
      porcentaje: porcentajeDe(m),
      tipoCambioFaltante: m.tipoCambioFaltante,
    }
  })
  return asc.reverse()
}

function addMonths(periodo: string, n: number): string {
  const [y, m] = periodo.split("-").map(Number)
  const idx = y * 12 + (m - 1) + n
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`
}

/**
 * Serie de la curva: tramo real con `acumuladoUsd`; los escenarios (base/favorable/riesgo)
 * siguen siendo estimativos sin dato real (FR-018): se reusan los incrementos del mock
 * encadenados desde el último valor real, para que el cono nazca en el dato real.
 */
export function buildRoiChartData(
  roi: RoiRealizado,
  proyeccionMock: ROIDataPoint[]
): { data: ROIDataPoint[]; fechaHoy: string } {
  if (roi.meses.length === 0) return { data: [], fechaHoy: "" }

  const real: ROIDataPoint[] = roi.meses.map((m) => ({ fecha: m.periodo, real: parseMonto(m.acumuladoUsd) }))
  const ultimo = real[real.length - 1]
  const ref = [...proyeccionMock].reverse().find((p) => p.real !== undefined)?.real ?? 0
  const proj = proyeccionMock.filter((p) => p.base !== undefined)

  const estimativo: ROIDataPoint[] = proj.map((p, i) => ({
    fecha: addMonths(ultimo.fecha, i + 1),
    base: (ultimo.real ?? 0) + ((p.base ?? 0) - ref),
    favorable: (ultimo.real ?? 0) + ((p.favorable ?? 0) - ref),
    riesgo: (ultimo.real ?? 0) + ((p.riesgo ?? 0) - ref),
  }))

  return { data: [...real, ...estimativo], fechaHoy: ultimo.fecha }
}
