import { describe, it, expect } from "vitest"
import {
  buildComparativaGeneracionMesActual,
  buildComparativaGeneracionSeries,
  buildComparativaGeneracionDiaria,
  buildComparativaGeneracionMensualDiaria,
} from "@/lib/energia-comparativa"
import type {
  ConsolidadoMedidorPrincipal,
  RegistroEnergiaDia,
  RegistroEnergiaDiario,
  RegistroEnergiaMensual,
  RegistroMedidorPrincipal,
} from "@/lib/api/types"

function dimms(periodo: string, kwh: number | null): { periodo: string; dato: ConsolidadoMedidorPrincipal } {
  return {
    periodo,
    dato: {
      desde: `${periodo}-01T00:00:00.000Z`,
      hasta: `${periodo}-28T00:00:00.000Z`,
      totalRegistros: 1,
      energiaActivaExportadaKwh: kwh,
    },
  }
}

describe("lib/energia-comparativa", () => {
  describe("buildComparativaGeneracionMesActual", () => {
    it("combines DIMMs and Huawei values for the same period", () => {
      const punto = buildComparativaGeneracionMesActual(
        "2026-09",
        dimms("2026-09", 1000).dato,
        { periodo: "2026-09", energiaMesKwh: 900, ingresoMes: 100 }
      )
      expect(punto).toEqual({
        periodo: "2026-09",
        label: "Septiembre 2026",
        dimmsKwh: 1000,
        huaweiKwh: 900,
      })
    })

    it("keeps dimmsKwh null when the DIMMs source has no data (not fabricated)", () => {
      const punto = buildComparativaGeneracionMesActual("2026-09", null, {
        periodo: "2026-09",
        energiaMesKwh: 900,
        ingresoMes: 100,
      })
      expect(punto.dimmsKwh).toBeNull()
      expect(punto.huaweiKwh).toBe(900)
    })

    it("keeps huaweiKwh null when the Huawei source has no data (not fabricated)", () => {
      const punto = buildComparativaGeneracionMesActual("2026-09", dimms("2026-09", 1000).dato, null)
      expect(punto.huaweiKwh).toBeNull()
      expect(punto.dimmsKwh).toBe(1000)
    })
  })

  describe("buildComparativaGeneracionSeries", () => {
    it("aligns DIMMs and Huawei points by periodo, sorted ascending", () => {
      const dimmsPorPeriodo = [dimms("2026-08", 800), dimms("2026-07", 700)]
      const huawei: RegistroEnergiaMensual[] = [
        { periodo: "2026-07", energiaMesKwh: 650, ingresoMes: 10 },
        { periodo: "2026-08", energiaMesKwh: 750, ingresoMes: 10 },
      ]

      const series = buildComparativaGeneracionSeries(dimmsPorPeriodo, huawei)

      expect(series).toEqual([
        { periodo: "2026-07", label: "Julio 2026", dimmsKwh: 700, huaweiKwh: 650 },
        { periodo: "2026-08", label: "Agosto 2026", dimmsKwh: 800, huaweiKwh: 750 },
      ])
    })

    it("leaves a gap (null) for a period present in Huawei but missing in DIMMs", () => {
      const dimmsPorPeriodo = [dimms("2026-08", 800)]
      const huawei: RegistroEnergiaMensual[] = [
        { periodo: "2026-07", energiaMesKwh: 650, ingresoMes: 10 },
        { periodo: "2026-08", energiaMesKwh: 750, ingresoMes: 10 },
      ]

      const series = buildComparativaGeneracionSeries(dimmsPorPeriodo, huawei)

      expect(series.find((p) => p.periodo === "2026-07")).toEqual({
        periodo: "2026-07",
        label: "Julio 2026",
        dimmsKwh: null,
        huaweiKwh: 650,
      })
    })

    it("leaves a gap (null) for a period present in DIMMs but missing in Huawei", () => {
      const dimmsPorPeriodo = [dimms("2026-07", 700), dimms("2026-08", 800)]
      const huawei: RegistroEnergiaMensual[] = [
        { periodo: "2026-08", energiaMesKwh: 750, ingresoMes: 10 },
      ]

      const series = buildComparativaGeneracionSeries(dimmsPorPeriodo, huawei)

      expect(series.find((p) => p.periodo === "2026-07")).toEqual({
        periodo: "2026-07",
        label: "Julio 2026",
        dimmsKwh: 700,
        huaweiKwh: null,
      })
    })
  })

  describe("buildComparativaGeneracionDiaria", () => {
    function dimmsRegistro(fechaHora: string, wh: number | null): RegistroMedidorPrincipal {
      return { fechaHora, energiaActivaExportadaWh: wh }
    }
    function huaweiRegistro(capturadoEn: string, kwh: number | null): RegistroEnergiaDia {
      return {
        capturadoEn,
        energiaDiaKwh: kwh,
        ingresoDia: null,
        energiaTotalKwh: null,
        energiaInyectadaDiaKwh: null,
        energiaConsumidaDiaKwh: null,
      }
    }

    it("returns [] when neither source has any registros for the day", () => {
      expect(buildComparativaGeneracionDiaria([], [])).toEqual([])
    })

    it("dimmsKwh is the nominal sum (Wh→kWh) of the DIMMs interval deltas inside that hour only (not cumulative)", () => {
      const dimms = [
        dimmsRegistro("2026-09-22T08:00:00-03:00", 500), // 0.5 kWh
        dimmsRegistro("2026-09-22T08:15:00-03:00", 500), // +0.5 kWh
        dimmsRegistro("2026-09-22T09:00:00-03:00", 1000), // 1 kWh
      ]
      const result = buildComparativaGeneracionDiaria(dimms, [])

      expect(result).toEqual([
        { label: "08:00", dimmsKwh: 1, huaweiKwh: null },
        { label: "09:00", dimmsKwh: 1, huaweiKwh: null },
      ])
    })

    it("huaweiKwh is the nominal energy of the hour: difference between consecutive cumulative values (first hour = its cumulative)", () => {
      const huawei = [huaweiRegistro("2026-09-22T08:30:00-03:00", 3.5), huaweiRegistro("2026-09-22T09:10:00-03:00", 5)]
      const result = buildComparativaGeneracionDiaria([], huawei)

      expect(result).toEqual([
        { label: "08:00", dimmsKwh: null, huaweiKwh: 3.5 },
        { label: "09:00", dimmsKwh: null, huaweiKwh: 1.5 },
      ])
    })

    it("emits one point per hour bucket present in either source (union), aligned by hour", () => {
      const dimms = [dimmsRegistro("2026-09-22T08:00:00-03:00", 500)]
      const huawei = [huaweiRegistro("2026-09-22T09:00:00-03:00", 2)]

      const result = buildComparativaGeneracionDiaria(dimms, huawei)

      expect(result).toEqual([
        { label: "08:00", dimmsKwh: 0.5, huaweiKwh: null },
        { label: "09:00", dimmsKwh: 0, huaweiKwh: 2 },
      ])
    })

    it("keeps dimmsKwh null for every point when DIMMs has no registros at all (source unavailable, not fabricated zero)", () => {
      const huawei = [huaweiRegistro("2026-09-22T08:00:00-03:00", 1)]
      const result = buildComparativaGeneracionDiaria([], huawei)
      expect(result.every((p) => p.dimmsKwh === null)).toBe(true)
    })

    it("converts a UTC (Z) Huawei timestamp to Argentina local hour instead of reading the raw UTC digits (regression: was off by 3h)", () => {
      // 17:00 UTC = 14:00 hora Argentina (UTC-3)
      const huawei = [huaweiRegistro("2026-09-22T17:00:00.000Z", 10)]
      const result = buildComparativaGeneracionDiaria([], huawei)
      expect(result).toEqual([{ label: "14:00", dimmsKwh: null, huaweiKwh: 10 }])
    })

    it("keeps huaweiKwh null for every point when Huawei has no registros at all", () => {
      const dimms = [dimmsRegistro("2026-09-22T08:00:00-03:00", 500000)]
      const result = buildComparativaGeneracionDiaria(dimms, [])
      expect(result.every((p) => p.huaweiKwh === null)).toBe(true)
    })

    it("treats a null energiaActivaExportadaWh delta as 0 contribution (not fabricated, not a gap)", () => {
      const dimms = [
        dimmsRegistro("2026-09-22T08:00:00-03:00", 500),
        dimmsRegistro("2026-09-22T09:00:00-03:00", null),
      ]
      const result = buildComparativaGeneracionDiaria(dimms, [])
      expect(result.find((p) => p.label === "09:00")?.dimmsKwh).toBe(0)
    })

    it("DIMMs example from the contract: 08:15=1000, 08:30=1500, 09:00=2000 Wh → 2.5 and 2 kWh (not 2.5 and 4.5)", () => {
      const dimms = [
        dimmsRegistro("2026-09-22T08:15:00-03:00", 1000),
        dimmsRegistro("2026-09-22T08:30:00-03:00", 1500),
        dimmsRegistro("2026-09-22T09:00:00-03:00", 2000),
      ]
      const result = buildComparativaGeneracionDiaria(dimms, [])
      expect(result.map((p) => p.dimmsKwh)).toEqual([2.5, 2])
    })

    it("Huawei cumulative 3, 7, 12 → nominal 3, 4, 5", () => {
      const huawei = [
        huaweiRegistro("2026-09-22T08:00:00-03:00", 3),
        huaweiRegistro("2026-09-22T09:00:00-03:00", 7),
        huaweiRegistro("2026-09-22T10:00:00-03:00", 12),
      ]
      const result = buildComparativaGeneracionDiaria([], huawei)
      expect(result.map((p) => p.huaweiKwh)).toEqual([3, 4, 5])
    })

    it("never emits a negative Huawei value when the cumulative decreases (counter reset/correction → 0)", () => {
      const huawei = [
        huaweiRegistro("2026-09-22T08:00:00-03:00", 10),
        huaweiRegistro("2026-09-22T09:00:00-03:00", 4),
        huaweiRegistro("2026-09-22T10:00:00-03:00", 9),
      ]
      const result = buildComparativaGeneracionDiaria([], huawei)
      expect(result.map((p) => p.huaweiKwh)).toEqual([10, 0, 5])
    })

    it("does not invent hours for a Huawei gap: the next hour's delta spans the gap", () => {
      const huawei = [
        huaweiRegistro("2026-09-22T08:00:00-03:00", 2),
        huaweiRegistro("2026-09-22T11:00:00-03:00", 8),
      ]
      const result = buildComparativaGeneracionDiaria([], huawei)
      expect(result).toEqual([
        { label: "08:00", dimmsKwh: null, huaweiKwh: 2 },
        { label: "11:00", dimmsKwh: null, huaweiKwh: 6 },
      ])
    })

    it("an hour present only in DIMMs adds 0 Huawei energy (cumulative carried forward, no new delta)", () => {
      const dimms = [dimmsRegistro("2026-09-22T10:00:00-03:00", 100)]
      const huawei = [huaweiRegistro("2026-09-22T09:00:00-03:00", 5)]
      const result = buildComparativaGeneracionDiaria(dimms, huawei)
      expect(result).toEqual([
        { label: "09:00", dimmsKwh: 0, huaweiKwh: 5 },
        { label: "10:00", dimmsKwh: 0.1, huaweiKwh: 0 },
      ])
    })

    it("totals reconcile: Σ DIMMs hours = Σ Wh/1000 and Σ Huawei deltas = last cumulative", () => {
      const dimms = [
        dimmsRegistro("2026-09-22T08:00:00-03:00", 1200),
        dimmsRegistro("2026-09-22T09:00:00-03:00", 3400),
        dimmsRegistro("2026-09-22T09:30:00-03:00", 600),
      ]
      const huawei = [
        huaweiRegistro("2026-09-22T08:00:00-03:00", 1.2),
        huaweiRegistro("2026-09-22T09:30:00-03:00", 5.2),
      ]
      const result = buildComparativaGeneracionDiaria(dimms, huawei)
      const sumDimms = result.reduce((acc, p) => acc + (p.dimmsKwh ?? 0), 0)
      const sumHuawei = result.reduce((acc, p) => acc + (p.huaweiKwh ?? 0), 0)
      expect(sumDimms).toBeCloseTo(5.2, 6)
      expect(sumHuawei).toBeCloseTo(5.2, 6)
    })
  })

  describe("buildComparativaGeneracionMensualDiaria", () => {
    function dimmsRegistro(fechaHora: string, wh: number | null): RegistroMedidorPrincipal {
      return { fechaHora, energiaActivaExportadaWh: wh }
    }
    function diario(fecha: string, kwh: number | null): RegistroEnergiaDiario {
      return { fecha, energiaDiaKwh: kwh, ingresoDia: null }
    }
    const pasado = new Date(2027, 0, 15) // hoy posterior al mes consultado

    it("returns one row per calendar day: 31-day month", () => {
      const rows = buildComparativaGeneracionMensualDiaria("2026-12", pasado, [], [])
      expect(rows).toHaveLength(31)
      expect(rows[0]).toEqual({ label: "1", fecha: "2026-12-01", dimmsKwh: null, huaweiKwh: null })
      expect(rows[30].fecha).toBe("2026-12-31")
    })

    it("returns 28 or 29 rows for February depending on leap year", () => {
      expect(buildComparativaGeneracionMensualDiaria("2026-02", pasado, [], [])).toHaveLength(28)
      expect(buildComparativaGeneracionMensualDiaria("2028-02", new Date(2028, 5, 1), [], [])).toHaveLength(29)
    })

    it("cuts the current month at today", () => {
      const rows = buildComparativaGeneracionMensualDiaria("2026-12", new Date(2026, 11, 7), [], [])
      expect(rows).toHaveLength(7)
      expect(rows.at(-1)?.fecha).toBe("2026-12-07")
    })

    it("aggregates DIMMs by Argentina day, Wh→kWh (23:50-03:00 stays on day 1, 00:10-03:00 goes to day 2)", () => {
      const dimms = [
        dimmsRegistro("2026-12-01T23:50:00-03:00", 1000),
        dimmsRegistro("2026-12-01T10:00:00-03:00", 500),
        dimmsRegistro("2026-12-02T00:10:00-03:00", 2000),
      ]
      const rows = buildComparativaGeneracionMensualDiaria("2026-12", pasado, dimms, [])
      expect(rows[0].dimmsKwh).toBe(1.5)
      expect(rows[1].dimmsKwh).toBe(2)
      expect(rows[2].dimmsKwh).toBeNull()
    })

    it("aggregates by Argentina day when the timestamp is UTC (Z): 02:00Z on the 2nd is still the 1st at 23:00", () => {
      const dimms = [dimmsRegistro("2026-12-02T02:00:00.000Z", 1000)]
      const rows = buildComparativaGeneracionMensualDiaria("2026-12", pasado, dimms, [])
      expect(rows[0].dimmsKwh).toBe(1)
      expect(rows[1].dimmsKwh).toBeNull()
    })

    it("maps FusionSolar daily records by fecha", () => {
      const rows = buildComparativaGeneracionMensualDiaria("2026-12", pasado, [], [diario("2026-12-03", 12.5)])
      expect(rows[2].huaweiKwh).toBe(12.5)
      expect(rows[1].huaweiKwh).toBeNull()
    })

    it("distinguishes real zero (0) from no data (null) in both sources", () => {
      const dimms = [dimmsRegistro("2026-12-01T12:00:00-03:00", 0)]
      const rows = buildComparativaGeneracionMensualDiaria("2026-12", pasado, dimms, [diario("2026-12-01", 0)])
      expect(rows[0].dimmsKwh).toBe(0)
      expect(rows[0].huaweiKwh).toBe(0)
      expect(rows[1].dimmsKwh).toBeNull()
      expect(rows[1].huaweiKwh).toBeNull()
    })

    it("a failed/absent source (null) does not break the other series", () => {
      const dimms = [dimmsRegistro("2026-12-01T12:00:00-03:00", 1000)]
      const onlyDimms = buildComparativaGeneracionMensualDiaria("2026-12", pasado, dimms, null)
      expect(onlyDimms[0]).toMatchObject({ dimmsKwh: 1, huaweiKwh: null })
      const onlyHuawei = buildComparativaGeneracionMensualDiaria("2026-12", pasado, null, [diario("2026-12-01", 4)])
      expect(onlyHuawei[0]).toMatchObject({ dimmsKwh: null, huaweiKwh: 4 })
    })

    it("totals reconcile with the source totals", () => {
      const dimms = [
        dimmsRegistro("2026-12-01T10:00:00-03:00", 1000),
        dimmsRegistro("2026-12-05T10:00:00-03:00", 2500),
      ]
      const huawei = [diario("2026-12-01", 3), diario("2026-12-05", 4.5), diario("2026-12-06", null)]
      const rows = buildComparativaGeneracionMensualDiaria("2026-12", pasado, dimms, huawei)
      expect(rows.reduce((a, r) => a + (r.dimmsKwh ?? 0), 0)).toBeCloseTo(3.5, 6)
      expect(rows.reduce((a, r) => a + (r.huaweiKwh ?? 0), 0)).toBeCloseTo(7.5, 6)
    })

    it("ignores records outside the requested month", () => {
      const dimms = [dimmsRegistro("2026-11-30T12:00:00-03:00", 9999)]
      const rows = buildComparativaGeneracionMensualDiaria("2026-12", pasado, dimms, [diario("2026-11-30", 9)])
      expect(rows.every((r) => r.dimmsKwh === null && r.huaweiKwh === null)).toBe(true)
    })
  })
})
