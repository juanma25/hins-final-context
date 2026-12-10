"use server"

import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"

import { ForbiddenError, UnauthorizedError } from "@/lib/api/client"
import { updateParque } from "@/lib/api/parques"
import {
  actualizarEscenario,
  borrarGeneracionMes,
  cargarGeneracionEstimada,
  crearEscenario,
  listEscenarios,
} from "@/lib/api/proyecciones"
import type { GuardarRoiPayload, GuardarRoiResult, Parque, UpdateParqueDto } from "@/lib/api/types"
import { runCrudAction, type ActionResult } from "@/lib/crud-action"

/** Pantallas que muestran datos del parque (spec 016, FR-017). */
const RUTAS_PARQUE = ["/gdd/performance", "/gdd/roi", "/gdcv/performance", "/gdcv/roi"]

const MENSAJE_SIN_PERMISOS = "No tenés permisos para modificar este parque"

/** El backend responde 403 con textos técnicos ("Forbidden resource"): se unifica el mensaje. */
async function conMensajeDePermisos<T>(fn: () => Promise<T | null>): Promise<T | null> {
  try {
    return await fn()
  } catch (error) {
    if (error instanceof ForbiddenError) throw new Error(MENSAJE_SIN_PERMISOS)
    throw error
  }
}

export async function actualizarParqueAction(
  parqueId: string,
  dto: UpdateParqueDto
): Promise<ActionResult<Parque>> {
  return runCrudAction(() => conMensajeDePermisos(() => updateParque(parqueId, dto)), RUTAS_PARQUE)
}

/** Ejecuta una sección: "ok" o el mensaje de error (la sesión expirada redirige). */
async function seccion(fn: () => Promise<unknown>): Promise<string> {
  try {
    await conMensajeDePermisos(async () => {
      await fn()
      return null
    })
    return "ok"
  } catch (error) {
    if (error instanceof UnauthorizedError) redirect("/login")
    return error instanceof Error ? error.message : "Error al guardar los cambios"
  }
}

/**
 * Crea los escenarios que faltan y, si el nombre ya existe, actualiza ese registro.
 * Un reintento después de un alta parcial no vuelve a chocar con "nombre duplicado"
 * y deja pasar el resto del lote (el nombre es único por parque).
 */
async function guardarEscenarios(
  parqueId: string,
  escenarios: NonNullable<GuardarRoiPayload["escenarios"]>
): Promise<void> {
  const actuales = escenarios.crear.length > 0 ? await listEscenarios(parqueId) : []
  for (const dto of escenarios.crear) {
    const ya = actuales.find((e) => e.nombre.trim().toLowerCase() === dto.nombre.trim().toLowerCase())
    if (ya) {
      await actualizarEscenario(parqueId, ya.id, {
        variacionTarifaPct: dto.variacionTarifaPct,
        pvsystPct: dto.pvsystPct,
      })
    } else {
      const creado = await crearEscenario(parqueId, dto)
      if (creado) actuales.push(creado)
    }
  }
  for (const { id, dto } of escenarios.actualizar) await actualizarEscenario(parqueId, id, dto)
}

/**
 * Guarda "Editar datos de ROI" por sección (parque → generación → escenarios).
 * No es atómico: cada sección informa su resultado (FR-021) y las demás se intentan igual.
 */
export async function guardarRoiAction(parqueId: string, payload: GuardarRoiPayload): Promise<GuardarRoiResult> {
  const secciones: GuardarRoiResult["secciones"] = {}

  if (payload.parque && Object.keys(payload.parque).length > 0) {
    const dto = payload.parque
    secciones.parque = await seccion(() => updateParque(parqueId, dto))
  }

  const generacion = payload.generacion
  if (generacion && (generacion.upsert.length > 0 || generacion.borrar.length > 0)) {
    secciones.generacion = await seccion(async () => {
      if (generacion.upsert.length > 0) {
        await cargarGeneracionEstimada(parqueId, { registros: generacion.upsert })
      }
      for (const { anio, mes } of generacion.borrar) {
        await borrarGeneracionMes(parqueId, anio, mes)
      }
    })
  }

  const escenarios = payload.escenarios
  if (escenarios && (escenarios.crear.length > 0 || escenarios.actualizar.length > 0)) {
    secciones.escenarios = await seccion(() => guardarEscenarios(parqueId, escenarios))
  }

  const ok = Object.values(secciones).every((estado) => estado === "ok")
  if (Object.keys(secciones).length > 0 && Object.values(secciones).some((estado) => estado === "ok")) {
    for (const ruta of RUTAS_PARQUE) revalidatePath(ruta)
  }
  return { ok, secciones }
}
