import { apiFetch } from "@/lib/api/client"
import type {
  ActualizarEscenarioDto,
  CargarGeneracionEstimadaDto,
  CrearEscenarioDto,
  EscenarioProyeccion,
  GeneracionEstimadaMes,
} from "@/lib/api/types"

/** Generación estimada mensual del parque (`GET /parques/{id}/generacion-estimada`). */
export async function listGeneracionEstimada(parqueId: string): Promise<GeneracionEstimadaMes[]> {
  const result = await apiFetch<GeneracionEstimadaMes[]>(`/parques/${parqueId}/generacion-estimada`)
  return result ?? []
}

/** Carga el lote completo (todo o nada); un (año, mes) existente se reemplaza. */
export async function cargarGeneracionEstimada(
  parqueId: string,
  dto: CargarGeneracionEstimadaDto
): Promise<GeneracionEstimadaMes[] | null> {
  return apiFetch<GeneracionEstimadaMes[]>(`/parques/${parqueId}/generacion-estimada`, {
    method: "PUT",
    body: dto,
  })
}

export async function borrarGeneracionMes(parqueId: string, anio: number, mes: number): Promise<null> {
  await apiFetch(`/parques/${parqueId}/generacion-estimada/${anio}/${mes}`, { method: "DELETE" })
  return null
}

export async function listEscenarios(parqueId: string): Promise<EscenarioProyeccion[]> {
  const result = await apiFetch<EscenarioProyeccion[]>(`/parques/${parqueId}/escenarios`)
  return result ?? []
}

export async function crearEscenario(parqueId: string, dto: CrearEscenarioDto): Promise<EscenarioProyeccion | null> {
  return apiFetch<EscenarioProyeccion>(`/parques/${parqueId}/escenarios`, { method: "POST", body: dto })
}

export async function actualizarEscenario(
  parqueId: string,
  id: string,
  dto: ActualizarEscenarioDto
): Promise<EscenarioProyeccion | null> {
  return apiFetch<EscenarioProyeccion>(`/parques/${parqueId}/escenarios/${id}`, { method: "PATCH", body: dto })
}
