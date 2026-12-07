import { describe, it, expect, vi, beforeEach } from "vitest"

vi.mock("@/lib/api/client", () => ({
  apiFetch: vi.fn(),
  UnauthorizedError: class UnauthorizedError extends Error {
    constructor(message = "Sesión expirada o inválida") {
      super(message)
      this.name = "UnauthorizedError"
    }
  },
}))
vi.mock("@/lib/api/energia", () => ({ listEnergiaDiaria: vi.fn() }))
vi.mock("@/lib/api/medidor-principal", () => ({ listRegistrosMedidorPrincipal: vi.fn() }))

import { UnauthorizedError } from "@/lib/api/client"
import { listEnergiaDiaria } from "@/lib/api/energia"
import { listRegistrosMedidorPrincipal } from "@/lib/api/medidor-principal"
import { GET } from "@/app/api/parques/[parqueId]/energia-mes/route"

const ctx = { params: Promise.resolve({ parqueId: "p1" }) }
const req = (periodo?: string) =>
  new Request(`http://localhost/api/parques/p1/energia-mes${periodo ? `?periodo=${periodo}` : ""}`)

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(listEnergiaDiaria).mockResolvedValue([])
  vi.mocked(listRegistrosMedidorPrincipal).mockResolvedValue([])
})

describe("GET /api/parques/[parqueId]/energia-mes", () => {
  it("400 sin periodo o con formato inválido", async () => {
    expect((await GET(req(), ctx)).status).toBe(400)
    expect((await GET(req("2026-13"), ctx)).status).toBe(400)
    expect((await GET(req("2026-12-01"), ctx)).status).toBe(400)
  })

  it("devuelve registros diarios y del medidor principal del mes (ventana en hora Argentina)", async () => {
    vi.mocked(listEnergiaDiaria).mockResolvedValue([{ fecha: "2026-11-02", energiaDiaKwh: 5, ingresoDia: 1 }])
    vi.mocked(listRegistrosMedidorPrincipal).mockResolvedValue([
      { fechaHora: "2026-11-02T10:00:00-03:00", energiaActivaExportadaWh: 1000 },
    ])
    const res = await GET(req("2026-11"), ctx)
    expect(res.status).toBe(200)
    expect(listEnergiaDiaria).toHaveBeenCalledWith("p1", "2026-11")
    expect(listRegistrosMedidorPrincipal).toHaveBeenCalledWith(
      "p1",
      "2026-11-01T00:00:00-03:00",
      "2026-12-01T00:00:00-03:00"
    )
    const body = await res.json()
    expect(body.registrosDiarios).toHaveLength(1)
    expect(body.registrosDimms).toHaveLength(1)
  })

  it("aísla fallos: si falla el medidor principal, devuelve registrosDimms=null y los diarios igual", async () => {
    vi.mocked(listEnergiaDiaria).mockResolvedValue([{ fecha: "2026-11-02", energiaDiaKwh: 5, ingresoDia: 1 }])
    vi.mocked(listRegistrosMedidorPrincipal).mockRejectedValue(new Error("boom"))
    const body = await (await GET(req("2026-11"), ctx)).json()
    expect(body.registrosDimms).toBeNull()
    expect(body.registrosDiarios).toHaveLength(1)
  })

  it("aísla fallos: si fallan los diarios, devuelve registrosDiarios=null", async () => {
    vi.mocked(listEnergiaDiaria).mockRejectedValue(new Error("boom"))
    const body = await (await GET(req("2026-11"), ctx)).json()
    expect(body.registrosDiarios).toBeNull()
    expect(body.registrosDimms).toEqual([])
  })

  it("401 ante UnauthorizedError", async () => {
    vi.mocked(listEnergiaDiaria).mockRejectedValue(new UnauthorizedError())
    expect((await GET(req("2026-11"), ctx)).status).toBe(401)
  })
})
