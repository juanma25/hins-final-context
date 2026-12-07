import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/api/usuarios", () => ({ getMe: vi.fn() }))
vi.mock("@/lib/api/parques", () => ({ getParque: vi.fn() }))
vi.mock("@/lib/api/proyecciones", () => ({
  listGeneracionEstimada: vi.fn(),
  listEscenarios: vi.fn(),
}))

import { GET } from "@/app/api/parques/[parqueId]/edicion-roi/route"
import { UnauthorizedError } from "@/lib/api/client"
import { getParque } from "@/lib/api/parques"
import { listEscenarios, listGeneracionEstimada } from "@/lib/api/proyecciones"
import { getMe } from "@/lib/api/usuarios"

const ctx = { params: Promise.resolve({ parqueId: "p1" }) }
const req = () => new Request("http://localhost/api/parques/p1/edicion-roi")

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(getMe).mockResolvedValue({ role: "HINS_ADMIN" } as never)
  vi.mocked(getParque).mockResolvedValue({ id: "p1" } as never)
  vi.mocked(listGeneracionEstimada).mockResolvedValue([])
  vi.mocked(listEscenarios).mockResolvedValue([])
})

describe("GET /api/parques/[parqueId]/edicion-roi", () => {
  it("rol sin permiso → 403", async () => {
    vi.mocked(getMe).mockResolvedValue({ role: "GDD_OWNER" } as never)
    const res = await GET(req(), ctx)
    expect(res.status).toBe(403)
    expect(getParque).not.toHaveBeenCalled()
  })

  it("HINS_ADMIN y AGC → 200 con parque, generación y escenarios", async () => {
    for (const role of ["HINS_ADMIN", "AGC"]) {
      vi.mocked(getMe).mockResolvedValue({ role } as never)
      const res = await GET(req(), ctx)
      expect(res.status).toBe(200)
      expect(await res.json()).toEqual({ parque: { id: "p1" }, generacion: [], escenarios: [] })
    }
  })

  it("parque inexistente → 404", async () => {
    vi.mocked(getParque).mockResolvedValue(null)
    expect((await GET(req(), ctx)).status).toBe(404)
  })

  it("sesión expirada → 401", async () => {
    vi.mocked(getMe).mockRejectedValue(new UnauthorizedError())
    expect((await GET(req(), ctx)).status).toBe(401)
  })
})
