import { describe, it, expect } from "vitest"

import { formatNumeroEsAr, parseNumeroEsAr } from "@/lib/numero-es-ar"

describe("parseNumeroEsAr", () => {
  it("interpreta punto como miles y coma como decimal", () => {
    expect(parseNumeroEsAr("21.000.000")).toBe(21000000)
    expect(parseNumeroEsAr("0,4")).toBe(0.4)
    expect(parseNumeroEsAr("1.250")).toBe(1250)
    expect(parseNumeroEsAr("1.250,5")).toBe(1250.5)
  })

  it("acepta signo y espacios", () => {
    expect(parseNumeroEsAr("-2")).toBe(-2)
    expect(parseNumeroEsAr(" 18 ")).toBe(18)
  })

  it("vacío o solo espacios → null", () => {
    expect(parseNumeroEsAr("")).toBeNull()
    expect(parseNumeroEsAr("   ")).toBeNull()
  })

  it("texto inválido → 'invalido'", () => {
    expect(parseNumeroEsAr("abc")).toBe("invalido")
    expect(parseNumeroEsAr("1,2,3")).toBe("invalido")
    expect(parseNumeroEsAr("1.2.3,4,5")).toBe("invalido")
    expect(parseNumeroEsAr("12a")).toBe("invalido")
  })
})

describe("formatNumeroEsAr", () => {
  it("formatea con punto de miles y coma decimal", () => {
    expect(formatNumeroEsAr(21000000)).toBe("21.000.000")
    expect(formatNumeroEsAr(0.4, 1)).toBe("0,4")
    expect(formatNumeroEsAr(1250)).toBe("1.250")
  })

  it("no agrega ceros decimales innecesarios", () => {
    expect(formatNumeroEsAr(18)).toBe("18")
    expect(formatNumeroEsAr(18.5)).toBe("18,5")
  })

  it("null/undefined → cadena vacía", () => {
    expect(formatNumeroEsAr(null)).toBe("")
    expect(formatNumeroEsAr(undefined)).toBe("")
  })
})
