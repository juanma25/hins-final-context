import { describe, it, expect, vi, afterEach } from "vitest"

vi.mock("@/lib/api/client", () => ({
  apiFetch: vi.fn(),
}))

import { apiFetch } from "@/lib/api/client"
import { getParque, createParque, updateParque, uploadFotoParque } from "@/lib/api/parques"

describe("lib/api/parques", () => {
  afterEach(() => vi.restoreAllMocks())

  it("returns null when backend returns 404", async () => {
    vi.mocked(apiFetch).mockResolvedValue(null)
    const result = await getParque("inexistente")
    expect(result).toBeNull()
  })

  it("passes through nullable fields untouched", async () => {
    const parque = {
      id: "1",
      proyectoId: "p1",
      potenciaTotalKwp: 100,
      fechaPuestaEnMarcha: "2026-01-01T00:00:00Z",
      stationExternalId: null,
      nombreExterno: null,
      direccion: null,
      longitud: null,
      latitud: null,
      contactoNombre: null,
      contactoInfo: null,
    }
    vi.mocked(apiFetch).mockResolvedValue(parque)
    const result = await getParque("1")
    expect(result).toEqual(parque)
  })

  it("createParque posts dto and returns created Parque", async () => {
    const created = {
      id: "2", proyectoId: "p1", potenciaTotalKwp: 50, fechaPuestaEnMarcha: "2026-01-01T00:00:00Z",
      stationExternalId: null, nombreExterno: null, direccion: null, longitud: null, latitud: null,
      contactoNombre: null, contactoInfo: null,
    }
    vi.mocked(apiFetch).mockResolvedValue(created)
    const dto = { proyectoId: "p1", potenciaTotalKwp: 50, fechaPuestaEnMarcha: "2026-01-01" }
    const result = await createParque(dto)
    expect(apiFetch).toHaveBeenCalledWith("/parques", { method: "POST", body: dto })
    expect(result).toEqual(created)
  })

  it("updateParque hace PATCH a /parques/{id} con el dto como body", async () => {
    vi.mocked(apiFetch).mockResolvedValue({ id: "7" })
    await updateParque("7", { nombreExterno: "Nuevo", equipamiento: null })
    expect(apiFetch).toHaveBeenCalledWith("/parques/7", {
      method: "PATCH",
      body: { nombreExterno: "Nuevo", equipamiento: null },
    })
  })

  it("uploadFotoParque hace PUT /parques/{id}/foto con FormData (campo foto)", async () => {
    vi.mocked(apiFetch).mockResolvedValue({ id: "7", fotoUrl: "/parques/7/foto?v=2" })
    const archivo = new Blob(["x"], { type: "image/png" })
    await uploadFotoParque("7", archivo)
    const [path, options] = vi.mocked(apiFetch).mock.calls.at(-1)!
    expect(path).toBe("/parques/7/foto")
    expect(options?.method).toBe("PUT")
    expect(options?.body).toBeInstanceOf(FormData)
    expect((options?.body as FormData).get("foto")).toBeInstanceOf(Blob)
  })
})
