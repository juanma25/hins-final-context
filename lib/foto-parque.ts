/** Foto del parque (spec 016): tipos y tamaño aceptados por el backend (JPEG, PNG o WebP, máx. 5 MB). */
export const TIPOS_FOTO_PERMITIDOS = ["image/jpeg", "image/png", "image/webp"] as const
export const MAX_BYTES_FOTO = 5 * 1024 * 1024

/** `null` si el archivo es válido; si no, el mensaje a mostrar. */
export function validarArchivoFoto(archivo: { type: string; size: number }): string | null {
  if (!(TIPOS_FOTO_PERMITIDOS as readonly string[]).includes(archivo.type)) {
    return "Formato no permitido. Usá JPG, PNG o WebP."
  }
  if (archivo.size === 0) return "El archivo está vacío."
  if (archivo.size > MAX_BYTES_FOTO) return "La foto supera los 5 MB."
  return null
}

/**
 * Ruta del proxy autenticado de la foto (`GET /api/parques/{id}/foto`). Conserva el `?v=` de
 * `fotoUrl` para romper la caché al reemplazar la foto. Sin foto → null.
 */
export function rutaFotoParque(parqueId: string, fotoUrl: string | null | undefined): string | null {
  if (!fotoUrl) return null
  const version = fotoUrl.split("?")[1]
  return `/api/parques/${parqueId}/foto${version ? `?${version}` : ""}`
}
