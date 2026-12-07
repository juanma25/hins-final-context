import { describe, it, expect } from "vitest"

import {
  aInicioOperaciones,
  aniosDisponibles,
  desdeInicioOperaciones,
  diffParqueForm,
  parqueAFormState,
  validarParqueForm,
  type ParqueFormState,
} from "@/lib/parque-edicion"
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
    potenciaAcopleKw: 1020,
    equipamiento: "Jinko Tiger Neo 72HL4",
    numeroMedidor: null,
    direccion: null,
    longitud: null,
    latitud: null,
    contactoNombre: null,
    contactoInfo: null,
    ...extra,
  }
}

describe("inicio de operaciones", () => {
  it("aInicioOperaciones arma YYYY-MM", () => {
    expect(aInicioOperaciones(5, 2024)).toBe("2024-05")
    expect(aInicioOperaciones(12, 2025)).toBe("2025-12")
  })

  it("desdeInicioOperaciones lo descompone", () => {
    expect(desdeInicioOperaciones("2024-05")).toEqual({ mes: 5, anio: 2024 })
  })
})

describe("aniosDisponibles", () => {
  it("va de 2000 hasta año actual + 5", () => {
    const anios = aniosDisponibles(2026)
    expect(anios[0]).toBe(2000)
    expect(anios[anios.length - 1]).toBe(2031)
  })
})

describe("parqueAFormState", () => {
  it("formatea los valores del parque", () => {
    expect(parqueAFormState(parque())).toEqual({
      nombre: "Parque General Roca",
      mesInicio: "5",
      anioInicio: "2024",
      capacidadKwp: "1.250",
      acopleKwp: "1.020",
      equipamiento: "Jinko Tiger Neo 72HL4",
    })
  })

  it("null → cadena vacía", () => {
    const s = parqueAFormState(parque({ potenciaAcopleKw: null, equipamiento: null, nombreExterno: null }))
    expect(s.acopleKwp).toBe("")
    expect(s.equipamiento).toBe("")
    expect(s.nombre).toBe("")
  })
})

describe("validarParqueForm", () => {
  const base: ParqueFormState = parqueAFormState(parque())

  it("estado válido → sin errores", () => {
    expect(validarParqueForm(base)).toEqual({})
  })

  it("nombre vacío o de más de 200 caracteres", () => {
    expect(validarParqueForm({ ...base, nombre: "  " }).nombre).toBeTruthy()
    expect(validarParqueForm({ ...base, nombre: "x".repeat(201) }).nombre).toBeTruthy()
    expect(validarParqueForm({ ...base, nombre: "x".repeat(200) }).nombre).toBeUndefined()
  })

  it("capacidad vacía, 0, negativa o inválida", () => {
    for (const v of ["", "0", "-5", "abc"]) {
      expect(validarParqueForm({ ...base, capacidadKwp: v }).capacidadKwp).toBeTruthy()
    }
  })

  it("acople: negativo inválido, vacío permitido", () => {
    expect(validarParqueForm({ ...base, acopleKwp: "-1" }).acopleKwp).toBeTruthy()
    expect(validarParqueForm({ ...base, acopleKwp: "" }).acopleKwp).toBeUndefined()
    expect(validarParqueForm({ ...base, acopleKwp: "0" }).acopleKwp).toBeUndefined()
  })

  it("equipamiento de más de 2000 caracteres", () => {
    expect(validarParqueForm({ ...base, equipamiento: "x".repeat(2001) }).equipamiento).toBeTruthy()
  })

  it("mes o año inválidos", () => {
    expect(validarParqueForm({ ...base, mesInicio: "" }).inicio).toBeTruthy()
    expect(validarParqueForm({ ...base, anioInicio: "" }).inicio).toBeTruthy()
  })
})

describe("diffParqueForm", () => {
  const inicial = parqueAFormState(parque())

  it("sin cambios → {}", () => {
    expect(diffParqueForm(inicial, { ...inicial })).toEqual({})
  })

  it("solo nombre (recortado)", () => {
    expect(diffParqueForm(inicial, { ...inicial, nombre: "  Nuevo  " })).toEqual({ nombreExterno: "Nuevo" })
  })

  it("vaciar equipamiento → null", () => {
    expect(diffParqueForm(inicial, { ...inicial, equipamiento: "" })).toEqual({ equipamiento: null })
  })

  it("vaciar acople → null; cambiarlo → número", () => {
    expect(diffParqueForm(inicial, { ...inicial, acopleKwp: "" })).toEqual({ potenciaAcopleKw: null })
    expect(diffParqueForm(inicial, { ...inicial, acopleKwp: "1.100" })).toEqual({ potenciaAcopleKw: 1100 })
  })

  it("cambiar el mes → inicioOperaciones", () => {
    expect(diffParqueForm(inicial, { ...inicial, mesInicio: "6" })).toEqual({ inicioOperaciones: "2024-06" })
  })

  it("cambiar capacidad → número", () => {
    expect(diffParqueForm(inicial, { ...inicial, capacidadKwp: "1.300,5" })).toEqual({ potenciaTotalKwp: 1300.5 })
  })

  it("campo opcional que ya estaba vacío y sigue vacío → sin cambio", () => {
    const sinAcople = parqueAFormState(parque({ potenciaAcopleKw: null, equipamiento: null }))
    expect(diffParqueForm(sinAcople, { ...sinAcople })).toEqual({})
  })
})
