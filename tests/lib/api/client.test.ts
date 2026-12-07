import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

describe("lib/api/client", () => {
  const originalFetch = global.fetch
  const originalEnv = process.env.HINS_API_BASE_URL

  beforeEach(() => {
    process.env.HINS_API_BASE_URL = "http://localhost:3000"
  })

  afterEach(() => {
    global.fetch = originalFetch
    process.env.HINS_API_BASE_URL = originalEnv
    vi.restoreAllMocks()
  })

  it("throws UnauthorizedError on 401", async () => {
    const { apiFetch, UnauthorizedError } = await import("@/lib/api/client")
    global.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ statusCode: 401, message: "Unauthorized" }), { status: 401 })
    )
    await expect(apiFetch("/usuarios/me")).rejects.toBeInstanceOf(UnauthorizedError)
  })

  it("throws ForbiddenError with backend message on 403", async () => {
    const { apiFetch, ForbiddenError } = await import("@/lib/api/client")
    global.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ statusCode: 403, message: "Sin acceso al parque" }), { status: 403 })
    )
    await expect(apiFetch("/parques/x/alarmas")).rejects.toMatchObject({
      constructor: ForbiddenError,
      message: "Sin acceso al parque",
    })
  })

  it("returns null on 404", async () => {
    const { apiFetch } = await import("@/lib/api/client")
    global.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ statusCode: 404, message: "No encontrado" }), { status: 404 })
    )
    const result = await apiFetch("/parques/inexistente")
    expect(result).toBeNull()
  })

  it("attaches Authorization Bearer header when token provided", async () => {
    const { apiFetch } = await import("@/lib/api/client")
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }))
    global.fetch = fetchMock
    await apiFetch("/usuarios/me", { token: "abc123" })
    const [, init] = fetchMock.mock.calls[0]
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer abc123")
  })

  it("resolves against HINS_API_BASE_URL", async () => {
    const { apiFetch } = await import("@/lib/api/client")
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }))
    global.fetch = fetchMock
    await apiFetch("/usuarios/me")
    const [url] = fetchMock.mock.calls[0]
    expect(url).toBe("http://localhost:3000/usuarios/me")
  })

  it("con body FormData no fija Content-Type ni serializa a JSON", async () => {
    const { apiFetch } = await import("@/lib/api/client")
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }))
    global.fetch = fetchMock
    const form = new FormData()
    form.append("foto", new Blob(["x"], { type: "image/png" }), "a.png")
    await apiFetch("/parques/p1/foto", { method: "PUT", body: form, token: "t" })
    const [, init] = fetchMock.mock.calls[0]
    expect(init.body).toBe(form)
    expect((init.headers as Record<string, string>)["Content-Type"]).toBeUndefined()
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer t")
  })

  it("con body JSON sigue fijando Content-Type application/json", async () => {
    const { apiFetch } = await import("@/lib/api/client")
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }))
    global.fetch = fetchMock
    await apiFetch("/parques/p1", { method: "PATCH", body: { a: 1 }, token: "t" })
    const [, init] = fetchMock.mock.calls[0]
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe("application/json")
    expect(init.body).toBe(JSON.stringify({ a: 1 }))
  })

  it("apiFetchRaw devuelve el Response crudo con Authorization", async () => {
    const { apiFetchRaw } = await import("@/lib/api/client")
    const respuesta = new Response("bin", { status: 200, headers: { "Content-Type": "image/png" } })
    const fetchMock = vi.fn().mockResolvedValue(respuesta)
    global.fetch = fetchMock
    const result = await apiFetchRaw("/parques/p1/foto", { token: "t" })
    expect(result).toBe(respuesta)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe("http://localhost:3000/parques/p1/foto")
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer t")
  })

  it("apiFetchRaw lanza UnauthorizedError en 401", async () => {
    const { apiFetchRaw, UnauthorizedError } = await import("@/lib/api/client")
    global.fetch = vi.fn().mockResolvedValue(new Response("{}", { status: 401 }))
    await expect(apiFetchRaw("/parques/p1/foto", { token: "t" })).rejects.toBeInstanceOf(UnauthorizedError)
  })
})
