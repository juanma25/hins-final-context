import { describe, it, expect } from "vitest"

import { MAX_BYTES_FOTO, rutaFotoParque, validarArchivoFoto } from "@/lib/foto-parque"

describe("validarArchivoFoto", () => {
  it("acepta JPG, PNG y WebP", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp"]) {
      expect(validarArchivoFoto({ type, size: 1000 })).toBeNull()
    }
  })

  it("rechaza otros formatos", () => {
    for (const type of ["application/pdf", "image/gif", "image/svg+xml", ""]) {
      expect(validarArchivoFoto({ type, size: 1000 })).toBe("Formato no permitido. Usá JPG, PNG o WebP.")
    }
  })

  it("5 MB exactos es válido; 5 MB + 1 no", () => {
    expect(MAX_BYTES_FOTO).toBe(5 * 1024 * 1024)
    expect(validarArchivoFoto({ type: "image/png", size: MAX_BYTES_FOTO })).toBeNull()
    expect(validarArchivoFoto({ type: "image/png", size: MAX_BYTES_FOTO + 1 })).toBe("La foto supera los 5 MB.")
  })

  it("archivo vacío", () => {
    expect(validarArchivoFoto({ type: "image/png", size: 0 })).toBe("El archivo está vacío.")
  })
})

describe("rutaFotoParque", () => {
  it("arma la ruta del proxy conservando la versión", () => {
    expect(rutaFotoParque("p1", "/parques/p1/foto?v=3")).toBe("/api/parques/p1/foto?v=3")
  })

  it("sin versión o sin foto", () => {
    expect(rutaFotoParque("p1", "/parques/p1/foto")).toBe("/api/parques/p1/foto")
    expect(rutaFotoParque("p1", null)).toBeNull()
    expect(rutaFotoParque("p1", undefined)).toBeNull()
  })
})
