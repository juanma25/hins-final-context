import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("@/lib/api/usuarios", () => ({ getMe: vi.fn() }))
vi.mock("@/lib/api/parques", () => ({ uploadFotoParque: vi.fn(), fetchFotoParque: vi.fn() }))

import { GET, PUT } from "@/app/api/parques/[parqueId]/foto/route"
import { ForbiddenError } from "@/lib/api/client"
import { fetchFotoParque, uploadFotoParque } from "@/lib/api/parques"
import { getMe } from "@/lib/api/usuarios"
import { MAX_BYTES_FOTO } from "@/lib/foto-parque"

const ctx = { params: Promise.resolve({ parqueId: "p1" }) }

function putRequest(archivo?: Blob, nombre = "foto.png"): Request {
  const form = new FormData()
  if (archivo) form.append("foto", archivo, nombre)
  return new Request("http://localhost/api/parques/p1/foto", { method: "PUT", body: form })
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(getMe).mockResolvedValue({ role: "HINS_ADMIN" } as never)
})

describe("PUT /api/parques/[parqueId]/foto", () => {
  it("sin campo foto → 400", async () => {
    expect((await PUT(putRequest(), ctx)).status).toBe(400)
    expect(uploadFotoParque).not.toHaveBeenCalled()
  })

  it("PDF → 400 sin llamar al backend", async () => {
    const res = await PUT(putRequest(new Blob(["x"], { type: "application/pdf" }), "a.pdf"), ctx)
    expect(res.status).toBe(400)
    expect(uploadFotoParque).not.toHaveBeenCalled()
  })

  it("más de 5 MB → 413 sin llamar al backend", async () => {
    const grande = new Blob([new Uint8Array(MAX_BYTES_FOTO + 1)], { type: "image/png" })
    expect((await PUT(putRequest(grande), ctx)).status).toBe(413)
    expect(uploadFotoParque).not.toHaveBeenCalled()
  })

  it("rol sin permiso → 403", async () => {
    vi.mocked(getMe).mockResolvedValue({ role: "GDD_OWNER" } as never)
    expect((await PUT(putRequest(new Blob(["x"], { type: "image/png" })), ctx)).status).toBe(403)
  })

  it("PNG válido → reenvía el archivo y devuelve el parque", async () => {
    vi.mocked(uploadFotoParque).mockResolvedValue({ id: "p1", fotoUrl: "/parques/p1/foto?v=2" } as never)
    const res = await PUT(putRequest(new Blob(["x"], { type: "image/png" })), ctx)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ id: "p1", fotoUrl: "/parques/p1/foto?v=2" })
    expect(vi.mocked(uploadFotoParque).mock.calls[0][0]).toBe("p1")
  })

  it("403 del backend → 403 con su mensaje", async () => {
    vi.mocked(uploadFotoParque).mockRejectedValue(new ForbiddenError("Sin permisos (requiere HINS_ADMIN)"))
    const res = await PUT(putRequest(new Blob(["x"], { type: "image/png" })), ctx)
    expect(res.status).toBe(403)
    expect((await res.json()).message).toBe("No tenés permisos para modificar este parque")
  })

  it("parque inexistente (backend null) → 404", async () => {
    vi.mocked(uploadFotoParque).mockResolvedValue(null)
    expect((await PUT(putRequest(new Blob(["x"], { type: "image/png" })), ctx)).status).toBe(404)
  })
})

describe("GET /api/parques/[parqueId]/foto", () => {
  it("backend 404 → 404 con el mensaje real del backend", async () => {
    vi.mocked(fetchFotoParque).mockResolvedValue(
      new Response(JSON.stringify({ message: "Parque no encontrado" }), { status: 404 })
    )
    const res = await GET(new Request("http://localhost/x"), ctx)
    expect(res.status).toBe(404)
    expect((await res.json()).message).toBe("Parque no encontrado")
  })

  it("backend 403 → 403", async () => {
    vi.mocked(fetchFotoParque).mockResolvedValue(new Response("{}", { status: 403 }))
    expect((await GET(new Request("http://localhost/x"), ctx)).status).toBe(403)
  })

  it("devuelve el binario con el Content-Type del backend", async () => {
    vi.mocked(fetchFotoParque).mockResolvedValue(
      new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { "Content-Type": "image/webp" } })
    )
    const res = await GET(new Request("http://localhost/x"), ctx)
    expect(res.status).toBe(200)
    expect(res.headers.get("Content-Type")).toBe("image/webp")
    expect(res.headers.get("Cache-Control")).toBe("private, max-age=3600")
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]))
  })
})
