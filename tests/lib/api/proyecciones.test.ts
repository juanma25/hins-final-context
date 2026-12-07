import { describe, it, expect, vi, beforeEach } from "vitest"

vi.mock("@/lib/api/client", () => ({ apiFetch: vi.fn() }))

import { apiFetch } from "@/lib/api/client"
import {
  actualizarEscenario,
  borrarGeneracionMes,
  cargarGeneracionEstimada,
  crearEscenario,
  listEscenarios,
  listGeneracionEstimada,
} from "@/lib/api/proyecciones"

describe("lib/api/proyecciones", () => {
  beforeEach(() => vi.clearAllMocks())

  it("listGeneracionEstimada hace GET y devuelve [] si el backend responde null", async () => {
    vi.mocked(apiFetch).mockResolvedValue(null)
    expect(await listGeneracionEstimada("p1")).toEqual([])
    expect(apiFetch).toHaveBeenCalledWith("/parques/p1/generacion-estimada")
  })

  it("cargarGeneracionEstimada hace PUT con { registros }", async () => {
    vi.mocked(apiFetch).mockResolvedValue([])
    const dto = { registros: [{ anio: 2024, mes: 5, energiaKwh: 129000 }] }
    await cargarGeneracionEstimada("p1", dto)
    expect(apiFetch).toHaveBeenCalledWith("/parques/p1/generacion-estimada", { method: "PUT", body: dto })
  })

  it("borrarGeneracionMes hace DELETE /{anio}/{mes}", async () => {
    vi.mocked(apiFetch).mockResolvedValue(null)
    await borrarGeneracionMes("p1", 2025, 3)
    expect(apiFetch).toHaveBeenCalledWith("/parques/p1/generacion-estimada/2025/3", { method: "DELETE" })
  })

  it("listEscenarios hace GET y devuelve [] si es null", async () => {
    vi.mocked(apiFetch).mockResolvedValue(null)
    expect(await listEscenarios("p1")).toEqual([])
    expect(apiFetch).toHaveBeenCalledWith("/parques/p1/escenarios")
  })

  it("crearEscenario hace POST y actualizarEscenario hace PATCH", async () => {
    vi.mocked(apiFetch).mockResolvedValue({ id: "e1" })
    const dto = { nombre: "Base", variacionTarifaPct: 0, pvsystPct: 90 }
    await crearEscenario("p1", dto)
    expect(apiFetch).toHaveBeenCalledWith("/parques/p1/escenarios", { method: "POST", body: dto })
    await actualizarEscenario("p1", "e1", { pvsystPct: 85 })
    expect(apiFetch).toHaveBeenCalledWith("/parques/p1/escenarios/e1", { method: "PATCH", body: { pvsystPct: 85 } })
  })
})
