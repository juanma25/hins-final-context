import { redirect } from "next/navigation"
import { ProjectsView } from "@/components/main/ProjectsView"
import { getCurrentRole } from "@/lib/api/guards"
import { listProyectos } from "@/lib/api/proyectos"
import { UnauthorizedError } from "@/lib/api/client"
import type { Proyecto } from "@/lib/api/types"
import { rutaFotoParque } from "@/lib/foto-parque"

async function loadProyectos(): Promise<Proyecto[]> {
  try {
    return await listProyectos()
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      redirect("/login")
    }
    throw error
  }
}

/**
 * Foto de cada proyecto = foto de su parque (spec 016), que el listado ya trae en `parques`.
 * El endpoint de la imagen solo lo leen HINS Admin, GDD y AGC; para otros roles no se muestra.
 */
async function fotosDeParques(proyectos: Proyecto[]): Promise<Record<string, string>> {
  const role = await getCurrentRole()
  if (role !== "HINS_ADMIN" && role !== "GDD_OWNER" && role !== "AGC") return {}
  const fotos: Record<string, string> = {}
  for (const proyecto of proyectos) {
    const parque = proyecto.parques?.[0]
    const ruta = parque ? rutaFotoParque(parque.id, parque.fotoUrl) : null
    if (ruta) fotos[proyecto.id] = ruta
  }
  return fotos
}

export default async function MainPage() {
  const proyectos = await loadProyectos()
  const fotos = await fotosDeParques(proyectos)
  return <ProjectsView initialProyectos={proyectos} fotosParque={fotos} />
}
