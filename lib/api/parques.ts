import { apiFetch, apiFetchRaw } from "@/lib/api/client"
import type { CreateParqueDto, Parque, UpdateParqueDto } from "@/lib/api/types"

export async function getParque(id: string): Promise<Parque | null> {
  return apiFetch<Parque>(`/parques/${id}`)
}

export async function createParque(dto: CreateParqueDto): Promise<Parque | null> {
  return apiFetch<Parque>("/parques", { method: "POST", body: dto })
}

/** Actualiza parcialmente un parque (`PATCH /parques/{id}`); `null` borra los opcionales. */
export async function updateParque(id: string, dto: UpdateParqueDto): Promise<Parque | null> {
  return apiFetch<Parque>(`/parques/${id}`, { method: "PATCH", body: dto })
}

/** Sube o reemplaza la foto (`PUT /parques/{id}/foto`, multipart, campo `foto`). */
export async function uploadFotoParque(id: string, archivo: Blob): Promise<Parque | null> {
  const form = new FormData()
  form.append("foto", archivo, archivo instanceof File ? archivo.name : "foto")
  return apiFetch<Parque>(`/parques/${id}/foto`, { method: "PUT", body: form })
}

/** Binario de la foto (`GET /parques/{id}/foto`); el caller maneja 404 (sin foto). */
export async function fetchFotoParque(id: string): Promise<Response> {
  return apiFetchRaw(`/parques/${id}/foto`)
}

/** Lista los parques de un proyecto (`GET /proyectos/{proyectoId}/parques`, publicado en el swagger del backend). */
export async function listParquesByProyecto(proyectoId: string): Promise<Parque[]> {
  const result = await apiFetch<Parque[]>(`/proyectos/${proyectoId}/parques`)
  return result ?? []
}

/** Primer parque de un proyecto — asume 1 parque por proyecto en el uso actual del producto. */
export async function getPrimaryParque(proyectoId: string): Promise<Parque | null> {
  const parques = await listParquesByProyecto(proyectoId)
  return parques[0] ?? null
}
