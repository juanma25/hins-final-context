// app/gdcv/roi/page.tsx
import { redirect } from "next/navigation"
import { GdcvPageHeading } from "@/components/gdcv/GdcvPageHeading"
import { GdcvRoiView } from "@/components/gdcv/GdcvRoiView"
import { resolveDashboardContext, type DashboardContext } from "@/lib/api/dashboard-context"
import { UnauthorizedError } from "@/lib/api/client"
import { getRoiRealizado } from "@/lib/api/roi"
import { getCurrentRole } from "@/lib/api/guards"
import { puedeEditarParque } from "@/lib/parque-permisos"
import { datosRoiFaltantes } from "@/lib/roi-edicion"
import { cargarBloqueIngresos } from "@/lib/ingresos-bloque"

interface GdcvRoiPageProps {
  searchParams: Promise<{ proyectoId?: string }>
}

async function loadContext(proyectoId: string): Promise<DashboardContext | null> {
  try {
    return await resolveDashboardContext(proyectoId)
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      redirect("/login")
    }
    throw error
  }
}

export default async function GdcvRoiPage({ searchParams }: GdcvRoiPageProps) {
  const { proyectoId } = await searchParams
  if (!proyectoId) {
    return <p className="text-sm text-muted-foreground">Falta el parámetro proyectoId.</p>
  }

  const context = await loadContext(proyectoId)
  if (!context) {
    return <p className="text-sm text-muted-foreground">Proyecto o parque no encontrado.</p>
  }

  // Edición de parque/ROI (spec 016): el nombre viene del servidor; el menú solo para HINS Admin y AGC.
  const puedeEditar = puedeEditarParque(await getCurrentRole())
  const faltantes = datosRoiFaltantes(context.parque)
  // Si faltan datos obligatorios, el encabezado muestra un modal (con acceso directo a "Editar ROI" si puede editar).
  const edicion = { parque: context.parque, puedeEditar, faltantesRoi: faltantes }

  // ROI realizado (alcance PARQUE): falla aislada, no tumba la pantalla.
  const roi = await cargarBloqueIngresos(() => getRoiRealizado(context.parque.id))

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      <GdcvPageHeading edicion={edicion} />
      <GdcvRoiView roi={roi} parque={context.parque} />
    </div>
  )
}
