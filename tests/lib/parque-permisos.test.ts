import { describe, it, expect } from "vitest"

import { puedeEditarParque } from "@/lib/parque-permisos"

describe("puedeEditarParque", () => {
  it("permite HINS_ADMIN y AGC", () => {
    expect(puedeEditarParque("HINS_ADMIN")).toBe(true)
    expect(puedeEditarParque("AGC")).toBe(true)
  })

  it("deniega GDD_OWNER, SOCIO y rol desconocido", () => {
    expect(puedeEditarParque("GDD_OWNER")).toBe(false)
    expect(puedeEditarParque("SOCIO")).toBe(false)
    expect(puedeEditarParque(null)).toBe(false)
    expect(puedeEditarParque(undefined)).toBe(false)
  })
})
