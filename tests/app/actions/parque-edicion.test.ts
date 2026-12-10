import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT")
  }),
}))
vi.mock("@/lib/api/parques", () => ({ updateParque: vi.fn() }))
vi.mock("@/lib/api/proyecciones", () => ({
  cargarGeneracionEstimada: vi.fn(),
  borrarGeneracionMes: vi.fn(),
  crearEscenario: vi.fn(),
  actualizarEscenario: vi.fn(),
  listEscenarios: vi.fn(),
}))

import { revalidatePath } from "next/cache"

import { actualizarParqueAction, guardarRoiAction } from "@/app/actions/parque-edicion"
import { ForbiddenError } from "@/lib/api/client"
import { updateParque } from "@/lib/api/parques"
import {
  actualizarEscenario,
  borrarGeneracionMes,
  cargarGeneracionEstimada,
  crearEscenario,
  listEscenarios,
} from "@/lib/api/proyecciones"

const RUTAS = ["/gdd/performance", "/gdd/roi", "/gdcv/performance", "/gdcv/roi"]

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(listEscenarios).mockResolvedValue([])
})

describe("actualizarParqueAction", () => {
  it("llama updateParque, revalida las 4 rutas y devuelve la entidad", async () => {
    vi.mocked(updateParque).mockResolvedValue({ id: "p1" } as never)
    const result = await actualizarParqueAction("p1", { nombreExterno: "Nuevo" })
    expect(updateParque).toHaveBeenCalledWith("p1", { nombreExterno: "Nuevo" })
    expect(result).toEqual({ entidad: { id: "p1" } })
    for (const ruta of RUTAS) expect(revalidatePath).toHaveBeenCalledWith(ruta)
  })

  it("ForbiddenError → mensaje de permisos", async () => {
    vi.mocked(updateParque).mockRejectedValue(new ForbiddenError("Forbidden resource"))
    const result = await actualizarParqueAction("p1", { nombreExterno: "X" })
    expect(result).toEqual({ error: "No tenés permisos para modificar este parque" })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("otro Error → su mensaje", async () => {
    vi.mocked(updateParque).mockRejectedValue(new Error("nombreExterno inválido"))
    const result = await actualizarParqueAction("p1", { nombreExterno: "X" })
    expect(result).toEqual({ error: "nombreExterno inválido" })
  })
})

describe("guardarRoiAction (sección parque)", () => {
  it("guarda los financieros y devuelve ok", async () => {
    vi.mocked(updateParque).mockResolvedValue({ id: "p1" } as never)
    const result = await guardarRoiAction("p1", { parque: { montoInvertidoUsd: 1 } })
    expect(updateParque).toHaveBeenCalledWith("p1", { montoInvertidoUsd: 1 })
    expect(result).toEqual({ ok: true, secciones: { parque: "ok" } })
    for (const ruta of RUTAS) expect(revalidatePath).toHaveBeenCalledWith(ruta)
  })

  it("si falla reporta el mensaje en la sección y no revalida", async () => {
    vi.mocked(updateParque).mockRejectedValue(new Error("plazo inválido"))
    const result = await guardarRoiAction("p1", { parque: { plazoProyectoAnios: 500 } })
    expect(result).toEqual({ ok: false, secciones: { parque: "plazo inválido" } })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("sin cambios → ok sin llamar al backend", async () => {
    const result = await guardarRoiAction("p1", {})
    expect(result).toEqual({ ok: true, secciones: {} })
    expect(updateParque).not.toHaveBeenCalled()
  })
})

describe("guardarRoiAction (sección generación)", () => {
  it("upsert en un solo lote y borrar por cada mes", async () => {
    vi.mocked(cargarGeneracionEstimada).mockResolvedValue([])
    vi.mocked(borrarGeneracionMes).mockResolvedValue(null)
    const registros = [
      { anio: 2024, mes: 5, energiaKwh: 1 },
      { anio: 2024, mes: 6, energiaKwh: 2 },
    ]
    const result = await guardarRoiAction("p1", {
      generacion: { upsert: registros, borrar: [{ anio: 2025, mes: 1 }, { anio: 2025, mes: 2 }] },
    })
    expect(cargarGeneracionEstimada).toHaveBeenCalledTimes(1)
    expect(cargarGeneracionEstimada).toHaveBeenCalledWith("p1", { registros })
    expect(borrarGeneracionMes).toHaveBeenCalledWith("p1", 2025, 1)
    expect(borrarGeneracionMes).toHaveBeenCalledWith("p1", 2025, 2)
    expect(result).toEqual({ ok: true, secciones: { generacion: "ok" } })
  })

  it("error en generación se reporta y no impide guardar el parque", async () => {
    vi.mocked(updateParque).mockResolvedValue({ id: "p1" } as never)
    vi.mocked(cargarGeneracionEstimada).mockRejectedValue(new Error("lote inválido"))
    const result = await guardarRoiAction("p1", {
      parque: { montoInvertidoUsd: 5 },
      generacion: { upsert: [{ anio: 2024, mes: 5, energiaKwh: -1 }], borrar: [] },
    })
    expect(result).toEqual({ ok: false, secciones: { parque: "ok", generacion: "lote inválido" } })
    expect(revalidatePath).toHaveBeenCalled()
  })
})

describe("guardarRoiAction (sección escenarios)", () => {
  it("crea y actualiza cada escenario", async () => {
    vi.mocked(crearEscenario).mockResolvedValue({ id: "n" } as never)
    vi.mocked(actualizarEscenario).mockResolvedValue({ id: "e1" } as never)
    const crear = [{ nombre: "Optimista", variacionTarifaPct: 2, pvsystPct: 100 }]
    const result = await guardarRoiAction("p1", {
      escenarios: { crear, actualizar: [{ id: "e1", dto: { pvsystPct: 85 } }] },
    })
    expect(crearEscenario).toHaveBeenCalledWith("p1", crear[0])
    expect(actualizarEscenario).toHaveBeenCalledWith("p1", "e1", { pvsystPct: 85 })
    expect(result).toEqual({ ok: true, secciones: { escenarios: "ok" } })
  })

  it("error en escenarios se reporta en su sección", async () => {
    vi.mocked(crearEscenario).mockRejectedValue(new Error("nombre duplicado"))
    const result = await guardarRoiAction("p1", {
      escenarios: { crear: [{ nombre: "Base", variacionTarifaPct: 0, pvsystPct: 90 }], actualizar: [] },
    })
    expect(result).toEqual({ ok: false, secciones: { escenarios: "nombre duplicado" } })
  })

  it("si el nombre ya existe, actualiza ese escenario en lugar de crearlo de nuevo", async () => {
    vi.mocked(listEscenarios).mockResolvedValue([
      { id: "opt", parqueId: "p1", nombre: "Optimista", variacionTarifaPct: 2, pvsystPct: 100 },
    ])
    vi.mocked(actualizarEscenario).mockResolvedValue({ id: "opt" } as never)
    vi.mocked(crearEscenario).mockResolvedValue({ id: "base" } as never)
    const result = await guardarRoiAction("p1", {
      escenarios: {
        crear: [
          { nombre: "optimista", variacionTarifaPct: 5, pvsystPct: 100 },
          { nombre: "Base", variacionTarifaPct: 0, pvsystPct: 90 },
        ],
        actualizar: [],
      },
    })
    expect(crearEscenario).toHaveBeenCalledTimes(1)
    expect(crearEscenario).toHaveBeenCalledWith("p1", { nombre: "Base", variacionTarifaPct: 0, pvsystPct: 90 })
    expect(actualizarEscenario).toHaveBeenCalledWith("p1", "opt", { variacionTarifaPct: 5, pvsystPct: 100 })
    expect(result.secciones.escenarios).toBe("ok")
  })
})
