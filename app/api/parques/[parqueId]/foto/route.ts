import { revalidatePath } from "next/cache"
import { NextResponse } from "next/server"

import { ForbiddenError, UnauthorizedError } from "@/lib/api/client"
import { fetchFotoParque, uploadFotoParque } from "@/lib/api/parques"
import { getMe } from "@/lib/api/usuarios"
import { MAX_BYTES_FOTO, validarArchivoFoto } from "@/lib/foto-parque"
import { puedeEditarParque } from "@/lib/parque-permisos"

interface RouteParams {
  params: Promise<{ parqueId: string }>
}

const RUTAS_PARQUE = ["/gdd/performance", "/gdd/roi", "/gdcv/performance", "/gdcv/roi"]

/**
 * Proxy autenticado de la imagen: el backend exige `Authorization`, que un `<img>` no puede
 * enviar, y el token vive en una cookie httpOnly (spec 016, R2).
 */
export async function GET(_request: Request, { params }: RouteParams) {
  const { parqueId } = await params
  try {
    const respuesta = await fetchFotoParque(parqueId)
    if (!respuesta.ok) {
      // Se propaga el estado y el mensaje reales del backend ("Parque no encontrado", "El parque no tiene foto"…).
      const data = (await respuesta.json().catch(() => null)) as { message?: string } | null
      return NextResponse.json(
        { message: data?.message ?? "No se pudo obtener la foto" },
        { status: respuesta.status }
      )
    }
    return new Response(respuesta.body, {
      status: 200,
      headers: {
        "Content-Type": respuesta.headers.get("Content-Type") ?? "application/octet-stream",
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: error.message }, { status: 401 })
    }
    return NextResponse.json({ message: "No se pudo obtener la foto" }, { status: 500 })
  }
}

/**
 * Sube o reemplaza la foto. Revalida tipo y tamaño también en el servidor antes de reenviar
 * (la validación del cliente es solo para dar feedback inmediato). Solo HINS_ADMIN y AGC.
 */
export async function PUT(request: Request, { params }: RouteParams) {
  const { parqueId } = await params

  try {
    const role = (await getMe())?.role
    if (!puedeEditarParque(role)) {
      return NextResponse.json({ message: "No tenés permisos para modificar este parque" }, { status: 403 })
    }

    const form = await request.formData().catch(() => null)
    const archivo = form?.get("foto")
    if (!(archivo instanceof Blob)) {
      return NextResponse.json({ message: "Falta el archivo de la foto" }, { status: 400 })
    }
    if (archivo.size > MAX_BYTES_FOTO) {
      return NextResponse.json({ message: "La foto supera los 5 MB." }, { status: 413 })
    }
    const errorArchivo = validarArchivoFoto({ type: archivo.type, size: archivo.size })
    if (errorArchivo) {
      return NextResponse.json({ message: errorArchivo }, { status: 400 })
    }

    const parque = await uploadFotoParque(parqueId, archivo)
    if (!parque) {
      return NextResponse.json({ message: "Parque no encontrado" }, { status: 404 })
    }
    for (const ruta of RUTAS_PARQUE) revalidatePath(ruta)
    return NextResponse.json(parque)
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: error.message }, { status: 401 })
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ message: "No tenés permisos para modificar este parque" }, { status: 403 })
    }
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "No se pudo guardar la foto" },
      { status: 500 }
    )
  }
}
