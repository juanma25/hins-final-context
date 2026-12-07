import type { UsuarioRole } from "@/lib/api/types"

/**
 * FR-003 (spec 016): solo HINS Admin y AGC ven el menú de edición del parque.
 * Rol desconocido (null/undefined) → denegado por defecto.
 *
 * Nota: hoy el backend exige HINS_ADMIN para guardar; hasta que habilite AGC,
 * AGC verá el menú pero los guardados responderán 403 (research R3).
 */
export function puedeEditarParque(role: UsuarioRole | null | undefined): boolean {
  return role === "HINS_ADMIN" || role === "AGC"
}
