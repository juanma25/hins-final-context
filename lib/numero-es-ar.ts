/**
 * Números en formato es-AR para los formularios de edición (spec 016, FR-019):
 * punto = separador de miles, coma = separador decimal.
 */

const CON_MILES = /^-?\d{1,3}(\.\d{3})+(,\d+)?$/
const SIN_MILES = /^-?\d+(,\d+)?$/

/**
 * Interpreta lo que el usuario tipeó.
 * - vacío / solo espacios → `null`
 * - texto que no es un número es-AR → `"invalido"`
 */
export function parseNumeroEsAr(texto: string): number | null | "invalido" {
  const t = texto.trim()
  if (t === "") return null
  if (!CON_MILES.test(t) && !SIN_MILES.test(t)) return "invalido"
  const n = Number(t.replace(/\./g, "").replace(",", "."))
  return Number.isFinite(n) ? n : "invalido"
}

/**
 * Formatea con punto de miles y coma decimal, sin ceros decimales de más.
 * No usa `Intl` porque `es-AR` no agrupa los números de 4 cifras (1250 → "1250").
 */
export function formatNumeroEsAr(valor: number | null | undefined, decimales = 2): string {
  if (valor === null || valor === undefined || !Number.isFinite(valor)) return ""
  const [entera, decimal] = Math.abs(valor).toFixed(decimales).split(".")
  const conMiles = entera.replace(/\B(?=(\d{3})+(?!\d))/g, ".")
  const sinCeros = decimal ? decimal.replace(/0+$/, "") : ""
  const signo = valor < 0 && (Number(entera) > 0 || sinCeros !== "") ? "-" : ""
  return signo + conMiles + (sinCeros ? `,${sinCeros}` : "")
}
