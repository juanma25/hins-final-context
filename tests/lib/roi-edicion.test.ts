import { describe, it, expect } from "vitest"

import {
  baselineTrasGuardado,
  buildGuardarRoiPayload,
  datosRoiFaltantes,
  diffEscenarios,
  diffGeneracion,
  diffRoiParque,
  escenariosAFormState,
  estaEnOperacion,
  omTotalAUsdPorKwp,
  omUsdPorKwpATotal,
  periodosAnio1,
  resumenEscenarios,
  roiAFormState,
  totalAnual,
  validarRoiForm,
  type RoiFormState,
} from "@/lib/roi-edicion"
import type { Parque } from "@/lib/api/types"

function parque(extra: Partial<Parque> = {}): Parque {
  return {
    id: "p1",
    proyectoId: "pr1",
    potenciaTotalKwp: 1250,
    fechaPuestaEnMarcha: "2024-05-01T03:00:00.000Z",
    inicioOperaciones: "2024-05",
    stationExternalId: null,
    nombreExterno: "Parque General Roca",
    montoInvertidoUsd: 21000000,
    plazoProyectoAnios: 20,
    costosOperativosAnualesUsd: 22500,
    incrementoAnualCostosPct: 2,
    degradacionAnualPct: 0.4,
    direccion: null,
    longitud: null,
    latitud: null,
    contactoNombre: null,
    contactoInfo: null,
    ...extra,
  }
}

describe("conversión O&M", () => {
  it("total anual ↔ u$s/kWp con 2 decimales", () => {
    expect(omTotalAUsdPorKwp(22500, 1250)).toBe(18)
    expect(omUsdPorKwpATotal(18, 1250)).toBe(22500)
    expect(omTotalAUsdPorKwp(1000, 3)).toBe(333.33)
    expect(omUsdPorKwpATotal(18.123, 1250)).toBe(22653.75)
  })

  it("capacidad ≤ 0 → null", () => {
    expect(omTotalAUsdPorKwp(22500, 0)).toBeNull()
    expect(omTotalAUsdPorKwp(22500, -1)).toBeNull()
    expect(omUsdPorKwpATotal(18, 0)).toBeNull()
  })

  it("sin total → null", () => {
    expect(omTotalAUsdPorKwp(null, 1250)).toBeNull()
  })
})

describe("estaEnOperacion", () => {
  it("inicio igual o anterior al mes actual → true", () => {
    expect(estaEnOperacion("2024-05", "2026-12-07")).toBe(true)
    expect(estaEnOperacion("2026-12", "2026-12-07")).toBe(true)
  })

  it("inicio futuro → false", () => {
    expect(estaEnOperacion("2027-01", "2026-12-07")).toBe(false)
  })
})

describe("roiAFormState (bloque financiero)", () => {
  it("formatea los valores del parque; O&M en u$s/kWp", () => {
    const s = roiAFormState(parque())
    expect(s.montoUsd).toBe("21.000.000")
    expect(s.plazoAnios).toBe("20")
    expect(s.omUsdPorKwp).toBe("18")
    expect(s.omIncrementoPct).toBe("2")
    expect(s.degradacionPct).toBe("0,4")
  })

  it("null → cadena vacía", () => {
    const s = roiAFormState(
      parque({
        montoInvertidoUsd: null,
        plazoProyectoAnios: null,
        costosOperativosAnualesUsd: null,
        incrementoAnualCostosPct: null,
        degradacionAnualPct: null,
      })
    )
    expect(s.montoUsd).toBe("")
    expect(s.omUsdPorKwp).toBe("")
    expect(s.degradacionPct).toBe("")
  })
})

describe("validarRoiForm (bloque financiero)", () => {
  const base: RoiFormState = roiAFormState(parque())

  it("estado válido → sin errores", () => {
    expect(validarRoiForm(base, 1250)).toEqual({})
  })

  it("monto negativo", () => {
    expect(validarRoiForm({ ...base, montoUsd: "-1" }, 1250).monto).toBeTruthy()
  })

  it("plazo 0, 101 o decimal", () => {
    for (const v of ["0", "101", "2,5"]) {
      expect(validarRoiForm({ ...base, plazoAnios: v }, 1250).plazo).toBeTruthy()
    }
    expect(validarRoiForm({ ...base, plazoAnios: "100" }, 1250).plazo).toBeUndefined()
  })

  it("incremento anual fuera de −100..1000", () => {
    expect(validarRoiForm({ ...base, omIncrementoPct: "-101" }, 1250).omIncremento).toBeTruthy()
    expect(validarRoiForm({ ...base, omIncrementoPct: "1001" }, 1250).omIncremento).toBeTruthy()
    expect(validarRoiForm({ ...base, omIncrementoPct: "-100" }, 1250).omIncremento).toBeUndefined()
  })

  it("degradación fuera de 0..100", () => {
    expect(validarRoiForm({ ...base, degradacionPct: "-1" }, 1250).degradacion).toBeTruthy()
    expect(validarRoiForm({ ...base, degradacionPct: "101" }, 1250).degradacion).toBeTruthy()
  })

  it("vacíos opcionales son válidos", () => {
    const vacio = { ...base, omUsdPorKwp: "", omIncrementoPct: "", degradacionPct: "", montoUsd: "", plazoAnios: "" }
    expect(validarRoiForm(vacio, 1250)).toEqual({})
  })

  it("O&M con capacidad 0 → pide cargar la capacidad primero", () => {
    expect(validarRoiForm(base, 0).om).toMatch(/capacidad instalada/i)
  })
})

describe("diffRoiParque", () => {
  const inicial = roiAFormState(parque())

  it("sin cambios → {}", () => {
    expect(diffRoiParque(inicial, { ...inicial }, 1250)).toEqual({})
  })

  it("monto con formato es-AR", () => {
    expect(diffRoiParque(inicial, { ...inicial, montoUsd: "25.000.000" }, 1250)).toEqual({
      montoInvertidoUsd: 25000000,
    })
  })

  it("O&M en u$s/kWp se guarda como total anual", () => {
    expect(diffRoiParque(inicial, { ...inicial, omUsdPorKwp: "20" }, 1250)).toEqual({
      costosOperativosAnualesUsd: 25000,
    })
  })

  it("O&M vaciado → null", () => {
    expect(diffRoiParque(inicial, { ...inicial, omUsdPorKwp: "" }, 1250)).toEqual({
      costosOperativosAnualesUsd: null,
    })
  })

  it("O&M sin cambio de texto no genera diff aunque el total redondeado difiera", () => {
    const raro = roiAFormState(parque({ costosOperativosAnualesUsd: 22503 }))
    expect(raro.omUsdPorKwp).toBe("18")
    expect(diffRoiParque(raro, { ...raro }, 1250)).toEqual({})
  })

  it("plazo, incremento y degradación", () => {
    expect(
      diffRoiParque(inicial, { ...inicial, plazoAnios: "25", omIncrementoPct: "3", degradacionPct: "" }, 1250)
    ).toEqual({ plazoProyectoAnios: 25, incrementoAnualCostosPct: 3, degradacionAnualPct: null })
  })
})

describe("periodosAnio1", () => {
  it("12 meses desde el inicio: inicio 2024-05 → mayo–dic 2024 y ene–abr 2025", () => {
    const p = periodosAnio1("2024-05")
    expect(p[5]).toEqual({ anio: 2024, mes: 5 })
    expect(p[12]).toEqual({ anio: 2024, mes: 12 })
    expect(p[1]).toEqual({ anio: 2025, mes: 1 })
    expect(p[4]).toEqual({ anio: 2025, mes: 4 })
    expect(Object.keys(p)).toHaveLength(12)
  })

  it("inicio en enero → todo el mismo año", () => {
    const p = periodosAnio1("2024-01")
    for (let m = 1; m <= 12; m++) expect(p[m]).toEqual({ anio: 2024, mes: m })
  })
})

describe("generación Año 1 en el estado del formulario", () => {
  const registros = [
    { anio: 2024, mes: 5, energiaKwh: 129000, anteriorAInicioOperaciones: false },
    { anio: 2025, mes: 1, energiaKwh: 207833, anteriorAInicioOperaciones: false },
    { anio: 2026, mes: 1, energiaKwh: 999, anteriorAInicioOperaciones: false },
  ]

  it("toma solo los 12 períodos del Año 1 y formatea con miles", () => {
    const s = roiAFormState(parque(), registros)
    expect(s.generacion[5]).toBe("129.000")
    expect(s.generacion[1]).toBe("207.833")
    expect(s.generacion[2]).toBe("")
  })

  it("totalAnual suma los valores válidos (vacíos = 0)", () => {
    const s = roiAFormState(parque(), registros)
    expect(totalAnual(s.generacion)).toBe(129000 + 207833)
  })

  it("totalAnual ignora textos inválidos", () => {
    expect(totalAnual({ 1: "1.000", 2: "abc", 3: "" })).toBe(1000)
  })

  it("validación: negativo o inválido marca el mes", () => {
    const s = roiAFormState(parque(), registros)
    s.generacion[3] = "-5"
    s.generacion[4] = "xx"
    const e = validarRoiForm(s, 1250)
    expect(e["gen-3"]).toBeTruthy()
    expect(e["gen-4"]).toBeTruthy()
    expect(e["gen-5"]).toBeUndefined()
  })
})

describe("diffGeneracion", () => {
  const registros = [
    { anio: 2024, mes: 5, energiaKwh: 129000, anteriorAInicioOperaciones: false },
    { anio: 2025, mes: 1, energiaKwh: 207833, anteriorAInicioOperaciones: false },
  ]
  const inicial = roiAFormState(parque(), registros)

  it("sin cambios → vacío", () => {
    expect(diffGeneracion(inicial, structuredClone(inicial), "2024-05")).toEqual({ upsert: [], borrar: [] })
  })

  it("mes nuevo y mes cambiado → upsert en su (año, mes)", () => {
    const actual = structuredClone(inicial)
    actual.generacion[6] = "100.333"
    actual.generacion[1] = "210.000"
    const d = diffGeneracion(inicial, actual, "2024-05")
    expect(d.borrar).toEqual([])
    expect(d.upsert).toEqual(
      expect.arrayContaining([
        { anio: 2024, mes: 6, energiaKwh: 100333 },
        { anio: 2025, mes: 1, energiaKwh: 210000 },
      ])
    )
    expect(d.upsert).toHaveLength(2)
  })

  it("mes vaciado que tenía valor → borrar", () => {
    const actual = structuredClone(inicial)
    actual.generacion[5] = ""
    expect(diffGeneracion(inicial, actual, "2024-05")).toEqual({
      upsert: [],
      borrar: [{ anio: 2024, mes: 5 }],
    })
  })

  it("mes vacío que sigue vacío → nada", () => {
    const actual = structuredClone(inicial)
    actual.generacion[7] = ""
    expect(diffGeneracion(inicial, actual, "2024-05")).toEqual({ upsert: [], borrar: [] })
  })
})

describe("escenarios", () => {
  const existentes = [
    { id: "e1", parqueId: "p1", nombre: "base", variacionTarifaPct: 1, pvsystPct: 95 },
    { id: "e2", parqueId: "p1", nombre: "Otro", variacionTarifaPct: 9, pvsystPct: 9 },
  ]

  it("sin escenarios → valores por defecto", () => {
    expect(escenariosAFormState([])).toEqual({
      optimista: { tarifaPct: "2", pvsystPct: "100" },
      base: { tarifaPct: "0", pvsystPct: "90" },
      conservador: { tarifaPct: "-2", pvsystPct: "80" },
    })
  })

  it("toma los existentes sin distinguir mayúsculas e ignora otros nombres", () => {
    const e = escenariosAFormState(existentes)
    expect(e.base).toEqual({ tarifaPct: "1", pvsystPct: "95" })
    expect(e.optimista).toEqual({ tarifaPct: "2", pvsystPct: "100" })
  })

  it("resumenEscenarios", () => {
    expect(resumenEscenarios(escenariosAFormState([]))).toBe("Opt 2% / 100% · Base 0% / 90% · Cons -2% / 80%")
  })

  it("validación de celdas", () => {
    const s = roiAFormState(parque())
    s.escenarios.optimista.tarifaPct = "1001"
    s.escenarios.base.tarifaPct = "-101"
    s.escenarios.conservador.pvsystPct = "201"
    s.escenarios.base.pvsystPct = "-1"
    const e = validarRoiForm(s, 1250)
    expect(e["esc-optimista-tarifa"]).toBeTruthy()
    expect(e["esc-base-tarifa"]).toBeTruthy()
    expect(e["esc-conservador-pvsyst"]).toBeTruthy()
    expect(e["esc-base-pvsyst"]).toBeTruthy()
    expect(e["esc-optimista-pvsyst"]).toBeUndefined()
  })

  it("celda vacía es error (hay que crear/actualizar con número)", () => {
    const s = roiAFormState(parque())
    s.escenarios.base.pvsystPct = ""
    expect(validarRoiForm(s, 1250)["esc-base-pvsyst"]).toBeTruthy()
  })

  describe("diffEscenarios (regla única: crear los inexistentes por nombre)", () => {
    it("sin existentes → crea los 3 aunque no se editen; no cuenta como edición", () => {
      const inicial = roiAFormState(parque(), [], [])
      const d = diffEscenarios([], inicial, structuredClone(inicial))
      expect(d.crear.map((c) => c.nombre)).toEqual(["Optimista", "Base", "Conservador"])
      expect(d.crear[2]).toEqual({ nombre: "Conservador", variacionTarifaPct: -2, pvsystPct: 80 })
      expect(d.actualizar).toEqual([])
      expect(d.editado).toBe(false)
    })

    it("existe solo Base → crea Optimista y Conservador", () => {
      const inicial = roiAFormState(parque(), [], existentes)
      const d = diffEscenarios(existentes, inicial, structuredClone(inicial))
      expect(d.crear.map((c) => c.nombre)).toEqual(["Optimista", "Conservador"])
      expect(d.actualizar).toEqual([])
    })

    it("existente sin cambios → nada que actualizar", () => {
      const todos = [
        { id: "a", parqueId: "p1", nombre: "Optimista", variacionTarifaPct: 2, pvsystPct: 100 },
        { id: "b", parqueId: "p1", nombre: "Base", variacionTarifaPct: 0, pvsystPct: 90 },
        { id: "c", parqueId: "p1", nombre: "Conservador", variacionTarifaPct: -2, pvsystPct: 80 },
      ]
      const inicial = roiAFormState(parque(), [], todos)
      expect(diffEscenarios(todos, inicial, structuredClone(inicial))).toEqual({ crear: [], actualizar: [], editado: false })
    })

    it("existente cambiado → actualizar solo los campos cambiados", () => {
      const inicial = roiAFormState(parque(), [], existentes)
      const actual = structuredClone(inicial)
      actual.escenarios.base.pvsystPct = "85"
      const d = diffEscenarios(existentes, inicial, actual)
      expect(d.actualizar).toEqual([{ id: "e1", dto: { pvsystPct: 85 } }])
      expect(d.editado).toBe(true)
    })

    it("escenario inexistente editado cuenta como edición", () => {
      const inicial = roiAFormState(parque(), [], [])
      const actual = structuredClone(inicial)
      actual.escenarios.conservador.tarifaPct = "-3"
      const d = diffEscenarios([], inicial, actual)
      expect(d.crear.find((c) => c.nombre === "Conservador")).toEqual({
        nombre: "Conservador",
        variacionTarifaPct: -3,
        pvsystPct: 80,
      })
      expect(d.editado).toBe(true)
    })
  })
})

describe("reintento después de un guardado parcial", () => {
  it("una corrección sobre una sección ya guardada vuelve a salir en el payload", () => {
    const inicial = roiAFormState(parque(), [], [])
    const form = structuredClone(inicial)
    form.montoUsd = "22.000.000"
    form.generacion[5] = "1.000"

    const primero = buildGuardarRoiPayload(parque(), [], inicial, form, false)
    expect(primero.parque?.montoInvertidoUsd).toBe(22000000)
    expect(primero.generacion?.upsert).toEqual([{ anio: 2024, mes: 5, energiaKwh: 1000 }])
    expect(primero.escenarios?.crear).toHaveLength(3)

    const aplicado = baselineTrasGuardado(inicial, form, {
      parque: "ok",
      generacion: "lote inválido",
      escenarios: "ok",
    })
    form.montoUsd = "23.000.000"
    const reintento = buildGuardarRoiPayload(parque(), [], aplicado.base, form, aplicado.escenariosSincronizados)
    expect(reintento.parque).toEqual({ montoInvertidoUsd: 23000000 })
    expect(reintento.generacion?.upsert).toEqual([{ anio: 2024, mes: 5, energiaKwh: 1000 }])
    expect(reintento.escenarios).toBeUndefined()
  })

  it("reponer un mes que el guardado anterior ya había borrado lo vuelve a enviar", () => {
    const inicial = roiAFormState(parque(), [{ anio: 2024, mes: 5, energiaKwh: 1000, anteriorAInicioOperaciones: false }], [])
    const vaciado = structuredClone(inicial)
    vaciado.generacion[5] = ""
    const aplicado = baselineTrasGuardado(inicial, vaciado, { generacion: "ok" })

    const restaurado = structuredClone(vaciado)
    restaurado.generacion[5] = "1.000"
    const payload = buildGuardarRoiPayload(parque(), [], aplicado.base, restaurado, false)
    expect(payload.generacion).toEqual({ upsert: [{ anio: 2024, mes: 5, energiaKwh: 1000 }], borrar: [] })
    expect(payload.parque).toBeUndefined()
  })

  it("editar un escenario ya sincronizado lo incluye aunque el GET inicial no lo tuviera", () => {
    const inicial = roiAFormState(parque(), [], [])
    const aplicado = baselineTrasGuardado(inicial, inicial, { escenarios: "ok" })
    const editado = structuredClone(aplicado.base)
    editado.escenarios.optimista.tarifaPct = "5"
    const payload = buildGuardarRoiPayload(parque(), [], aplicado.base, editado, aplicado.escenariosSincronizados)
    expect(payload.escenarios?.crear.find((c) => c.nombre === "Optimista")).toEqual({
      nombre: "Optimista",
      variacionTarifaPct: 5,
      pvsystPct: 100,
    })
  })
})

describe("datosRoiFaltantes", () => {
  it("parque completo → ninguno", () => {
    expect(datosRoiFaltantes(parque())).toEqual([])
  })

  it("sin monto invertido (null, undefined o 0)", () => {
    expect(datosRoiFaltantes(parque({ montoInvertidoUsd: null }))).toEqual(["monto invertido"])
    expect(datosRoiFaltantes(parque({ montoInvertidoUsd: undefined }))).toEqual(["monto invertido"])
    expect(datosRoiFaltantes(parque({ montoInvertidoUsd: 0 }))).toEqual(["monto invertido"])
  })

  it("sin plazo del proyecto", () => {
    expect(datosRoiFaltantes(parque({ plazoProyectoAnios: null }))).toEqual(["plazo del proyecto"])
  })

  it("faltan ambos", () => {
    expect(datosRoiFaltantes(parque({ montoInvertidoUsd: null, plazoProyectoAnios: null }))).toEqual([
      "monto invertido",
      "plazo del proyecto",
    ])
  })
})
