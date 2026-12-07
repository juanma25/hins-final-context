import { describe, it, expect } from "vitest"

import {
  buildHistoricoRealRows,
  buildRoiChartData,
  buildRoiRealizadoView,
  formatTirPct,
  motivoTirTexto,
} from "@/lib/roi-realizado"
import type { FinancieroRoi, MesRoiRealizado, RoiRealizado } from "@/lib/api/types"
import type { ROIDataPoint } from "@/data/gdd-roi-mock"

const mes = (over: Partial<MesRoiRealizado> & { periodo: string }): MesRoiRealizado => ({
  ingresoArs: "120000.00",
  tipoCambio: { valor: 1200, tipo: "REAL", periodicidad: "MENSUAL" },
  ingresoUsd: "100.00",
  acumuladoUsd: "100.00",
  porcentajeRecuperado: 10,
  tipoCambioFaltante: false,
  ...over,
})

const financiero = (over: Partial<FinancieroRoi> = {}): FinancieroRoi => ({
  inversionInicialUsd: "1000.00",
  plazoAnios: 20,
  tirRealizada: { valorPct: 8.5, motivo: null },
  tirProyectada: { valorPct: 14.52, motivo: null, escenario: null },
  ...over,
})

function roi(over: Partial<RoiRealizado> = {}): RoiRealizado {
  return {
    parqueId: "p1",
    socioId: null,
    fechaPuestaEnMarcha: "2024-03-01",
    inversionMeta: { valor: 1000, moneda: "USD", periodoRegistro: "2026-04" },
    sinInversionMeta: false,
    financiero: financiero(),
    meses: [
      mes({ periodo: "2024-03", acumuladoUsd: "100.00", porcentajeRecuperado: 10 }),
      mes({ periodo: "2024-04", ingresoArs: "240000.00", ingresoUsd: "200.00", acumuladoUsd: "300.00", porcentajeRecuperado: 30 }),
    ],
    resumen: {
      acumuladoUsd: "300.00",
      pendienteUsd: "700.00",
      porcentajeRecuperado: 30,
      mesesTranscurridos: 2,
      aniosTranscurridos: 0.2,
      mesesSinTipoCambio: [],
    },
    ...over,
  }
}

describe("buildRoiRealizadoView", () => {
  it("toma acumulado, pendiente y porcentaje del backend", () => {
    const v = buildRoiRealizadoView(roi())
    expect(v.recuperadoUsd).toBe(300)
    expect(v.pendienteUsd).toBe(700)
    expect(v.porcentaje).toBe(30)
    expect(v.totalInvertidoUsd).toBe(1000)
    expect(v.sinInversionMeta).toBe(false)
  })

  it("sinInversionMeta: muestra acumulado pero no pendiente ni porcentaje", () => {
    const v = buildRoiRealizadoView(
      roi({
        inversionMeta: null,
        sinInversionMeta: true,
        resumen: { ...roi().resumen, pendienteUsd: null, porcentajeRecuperado: null },
      })
    )
    expect(v.recuperadoUsd).toBe(300)
    expect(v.pendienteUsd).toBeNull()
    expect(v.porcentaje).toBeNull()
    expect(v.totalInvertidoUsd).toBeNull()
  })

  it("meses sin tipo de cambio: se informan, no se estiman en USD y sí suman en ARS", () => {
    const v = buildRoiRealizadoView(
      roi({
        meses: [
          mes({ periodo: "2024-03", tipoCambio: null, ingresoUsd: null, tipoCambioFaltante: true, acumuladoUsd: "0.00" }),
          mes({ periodo: "2024-04", ingresoArs: "240000.00", acumuladoUsd: "200.00" }),
        ],
        resumen: { ...roi().resumen, acumuladoUsd: "200.00", mesesSinTipoCambio: ["2024-03"] },
      })
    )
    expect(v.mesesSinTipoCambio).toEqual(["2024-03"])
    expect(v.recuperadoArs).toBe(360000)
    expect(v.recuperadoUsd).toBe(200)
  })

  it("tipo de cambio actual = el del último mes que lo tiene", () => {
    const v = buildRoiRealizadoView(
      roi({
        meses: [
          mes({ periodo: "2024-03", tipoCambio: { valor: 1000, tipo: "REAL", periodicidad: "MENSUAL" } }),
          mes({ periodo: "2024-04", tipoCambio: { valor: 1100, tipo: "REAL", periodicidad: "MENSUAL" } }),
          mes({ periodo: "2024-05", tipoCambio: null, ingresoUsd: null, tipoCambioFaltante: true }),
        ],
      })
    )
    expect(v.tipoCambioActual).toBe(1100)
  })

  it("timeline: inicio, hoy (último mes) y años transcurridos del backend", () => {
    const v = buildRoiRealizadoView(roi())
    expect(v.timeline).toEqual({ inicio: "Marzo 2024", hoy: "Abril 2024", anios: "0.2", pct: 30 })
  })

  it("sin meses: no hay datos", () => {
    expect(buildRoiRealizadoView(roi({ meses: [] })).hayDatos).toBe(false)
  })
})

describe("buildHistoricoRealRows", () => {
  it("ordena del más reciente al más antiguo, con ARS acumulado propio", () => {
    const rows = buildHistoricoRealRows(roi())
    expect(rows.map((r) => r.periodo)).toEqual(["Abril 2024", "Marzo 2024"])
    expect(rows[0]).toMatchObject({
      capRecuperadoUsd: 200,
      capRecuperadoArs: 240000,
      acumuladoUsd: 300,
      acumuladoArs: 360000,
      porcentaje: 30,
      tipoCambioFaltante: false,
    })
  })

  it("mes sin tipo de cambio: capital USD null y marcado", () => {
    const rows = buildHistoricoRealRows(
      roi({ meses: [mes({ periodo: "2024-03", tipoCambio: null, ingresoUsd: null, tipoCambioFaltante: true })] })
    )
    expect(rows[0].capRecuperadoUsd).toBeNull()
    expect(rows[0].tipoCambioFaltante).toBe(true)
  })
})

describe("buildRoiChartData", () => {
  const proy: ROIDataPoint[] = [
    { fecha: "2026-04", real: 6_000_000 },
    { fecha: "2026-05", base: 6_100_000, favorable: 6_200_000, riesgo: 6_050_000 },
    { fecha: "2026-06", base: 6_300_000, favorable: 6_500_000, riesgo: 6_100_000 },
  ]

  it("el tramo real usa acumuladoUsd por mes y fechaHoy es el último mes real", () => {
    const { data, fechaHoy } = buildRoiChartData(roi(), proy)
    expect(data.filter((d) => d.real !== undefined)).toEqual([
      { fecha: "2024-03", real: 100 },
      { fecha: "2024-04", real: 300 },
    ])
    expect(fechaHoy).toBe("2024-04")
  })

  it("la proyección estimativa arranca desde el último valor real (deltas del mock)", () => {
    const { data } = buildRoiChartData(roi(), proy)
    const proj = data.filter((d) => d.base !== undefined)
    expect(proj.map((d) => d.fecha)).toEqual(["2024-05", "2024-06"])
    expect(proj[0].base).toBe(300 + 100_000)
    expect(proj[1].favorable).toBe(300 + 500_000)
  })

  it("sin meses reales devuelve serie vacía", () => {
    expect(buildRoiChartData(roi({ meses: [] }), proy).data).toEqual([])
  })
})

describe("monto invertido cargado en el parque (spec 016)", () => {
  const sinMeta = () =>
    roi({
      inversionMeta: null,
      sinInversionMeta: true,
      resumen: { ...roi().resumen, pendienteUsd: null, porcentajeRecuperado: null },
    })

  it("sin registro de ROI en el backend, usa el monto del parque y calcula pendiente y porcentaje", () => {
    const v = buildRoiRealizadoView(sinMeta(), 2000)
    expect(v.totalInvertidoUsd).toBe(2000)
    expect(v.sinInversionMeta).toBe(false)
    expect(v.pendienteUsd).toBe(1700)
    expect(v.porcentaje).toBe(15)
    expect(v.timeline.pct).toBe(15)
  })

  it("el monto del parque tiene prioridad sobre la meta del backend si difieren", () => {
    const v = buildRoiRealizadoView(roi(), 2000)
    expect(v.totalInvertidoUsd).toBe(2000)
    expect(v.pendienteUsd).toBe(1700)
    expect(v.porcentaje).toBe(15)
  })

  it("si coincide con la meta del backend, se conservan sus valores", () => {
    const v = buildRoiRealizadoView(roi(), 1000)
    expect(v.pendienteUsd).toBe(700)
    expect(v.porcentaje).toBe(30)
  })

  it("monto del parque null o 0 → cae a la meta del backend", () => {
    expect(buildRoiRealizadoView(roi(), null).totalInvertidoUsd).toBe(1000)
    expect(buildRoiRealizadoView(roi(), 0).totalInvertidoUsd).toBe(1000)
    expect(buildRoiRealizadoView(sinMeta(), 0).sinInversionMeta).toBe(true)
  })

  it("el pendiente no baja de 0 si ya se recuperó más que el monto", () => {
    expect(buildRoiRealizadoView(sinMeta(), 200).pendienteUsd).toBe(0)
  })

  it("el histórico recalcula el porcentaje por mes con el monto del parque", () => {
    const filas = buildHistoricoRealRows(sinMeta(), 2000)
    expect(filas[0].porcentaje).toBe(15)
    expect(filas[1].porcentaje).toBe(5)
  })

  it("el histórico conserva el porcentaje del backend si el monto coincide o no se pasa", () => {
    expect(buildHistoricoRealRows(roi(), 1000)[0].porcentaje).toBe(30)
    expect(buildHistoricoRealRows(roi())[0].porcentaje).toBe(30)
  })
})

describe("formatTirPct", () => {
  it("formatea el porcentaje en es-AR con 2 decimales", () => {
    expect(formatTirPct(14.52)).toBe("14,52 %")
    expect(formatTirPct(8.5)).toBe("8,50 %")
    expect(formatTirPct(-3.1)).toBe("-3,10 %")
    expect(formatTirPct(0)).toBe("0,00 %")
  })
})

describe("motivoTirTexto", () => {
  it("traduce cada motivo del backend", () => {
    expect(motivoTirTexto("SIN_INVERSION")).toMatch(/inversi/i)
    expect(motivoTirTexto("SIN_PLAZO")).toMatch(/plazo/i)
    expect(motivoTirTexto("SIN_INGRESOS")).toMatch(/ingresos/i)
    expect(motivoTirTexto("SIN_GENERACION_ESTIMADA")).toMatch(/generaci/i)
    expect(motivoTirTexto("SIN_TARIFA_BASE")).toMatch(/tarifa/i)
    expect(motivoTirTexto("SIN_RAIZ")).toMatch(/rango/i)
    expect(motivoTirTexto("SOLO_PARQUE")).toMatch(/parque/i)
  })

  it("null → null", () => {
    expect(motivoTirTexto(null)).toBeNull()
  })
})

describe("buildRoiRealizadoView — TIR", () => {
  it("expone TIR proyectada y real formateadas, sin motivo", () => {
    const v = buildRoiRealizadoView(roi())
    expect(v.tirProyectada).toEqual({ valor: "14,52 %", motivo: null })
    expect(v.tirRealizada).toEqual({ valor: "8,50 %", motivo: null })
  })

  it("sin valor: devuelve el motivo traducido", () => {
    const v = buildRoiRealizadoView(
      roi({
        financiero: financiero({
          tirRealizada: { valorPct: null, motivo: "SIN_RAIZ" },
          tirProyectada: { valorPct: null, motivo: "SIN_PLAZO", escenario: null },
        }),
      })
    )
    expect(v.tirRealizada.valor).toBeNull()
    expect(v.tirRealizada.motivo).toBe(motivoTirTexto("SIN_RAIZ"))
    expect(v.tirProyectada.valor).toBeNull()
    expect(v.tirProyectada.motivo).toBe(motivoTirTexto("SIN_PLAZO"))
  })

  it("TIR calculable con valor 0 se muestra (no es 'sin dato')", () => {
    const v = buildRoiRealizadoView(roi({ financiero: financiero({ tirRealizada: { valorPct: 0, motivo: null } }) }))
    expect(v.tirRealizada.valor).toBe("0,00 %")
  })

  it("respuesta antigua sin `financiero`: ambas TIR quedan sin valor y sin romper", () => {
    const sinFinanciero = { ...roi(), financiero: undefined } as unknown as RoiRealizado
    const v = buildRoiRealizadoView(sinFinanciero)
    expect(v.tirRealizada).toEqual({ valor: null, motivo: null })
    expect(v.tirProyectada).toEqual({ valor: null, motivo: null })
  })
})
