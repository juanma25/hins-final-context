import { NextResponse } from "next/server"

import { ForbiddenError, UnauthorizedError } from "@/lib/api/client"
import { getParque } from "@/lib/api/parques"
import { listEscenarios, listGeneracionEstimada } from "@/lib/api/proyecciones"
import { getMe } from "@/lib/api/usuarios"
import { puedeEditarParque } from "@/lib/parque-permisos"

interface RouteParams {
  params: Promise<{ parqueId: string }>
}

/**
 * Boundary Server/Client (Principio II) para el panel "Editar datos de ROI":
 * agrega parque + generación estimada + escenarios al abrir el panel (spec 016, R4).
 * Solo HINS_ADMIN y AGC.
 */
export async function GET(_request: Request, { params }: RouteParams) {
  const { parqueId } = await params

  try {
    const role = (await getMe())?.role
    if (!puedeEditarParque(role)) {
      return NextResponse.json({ message: "Sin permisos" }, { status: 403 })
    }
    const [parque, generacion, escenarios] = await Promise.all([
      getParque(parqueId),
      listGeneracionEstimada(parqueId),
      listEscenarios(parqueId),
    ])
    if (!parque) {
      return NextResponse.json({ message: "Parque no encontrado" }, { status: 404 })
    }
    return NextResponse.json({ parque, generacion, escenarios })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: error.message }, { status: 401 })
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ message: error.message }, { status: 403 })
    }
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "Error al consultar los datos de ROI" },
      { status: 500 }
    )
  }
}
