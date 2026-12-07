import { NextResponse } from "next/server"
import { UnauthorizedError } from "@/lib/api/client"
import { listEnergiaDiaria } from "@/lib/api/energia"
import { listRegistrosMedidorPrincipal } from "@/lib/api/medidor-principal"
import { getArgentinaMonthRangeIso } from "@/lib/argentina-day-range"

interface RouteParams {
  params: Promise<{ parqueId: string }>
}

const PERIODO_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/

/**
 * Aísla cada fuente (specs/012, specs/017): una falla devuelve `null` para esa
 * serie sin ocultar la otra. `UnauthorizedError` se propaga como 401 único.
 */
async function aislar<T>(carga: () => Promise<T>): Promise<T | null> {
  try {
    return await carga()
  } catch (error) {
    if (error instanceof UnauthorizedError) throw error
    return null
  }
}

/**
 * Boundary Server/Client para la pestaña 1M con selector de mes (Principio II)
 * — evita exponer apiFetch/token al cliente. Devuelve los registros diarios
 * (FusionSolar) y los crudos del medidor principal del mes `periodo` (YYYY-MM)
 * para las barras por día. Ver specs/017-energia-nominal-barras-mes.
 */
export async function GET(request: Request, { params }: RouteParams) {
  const { parqueId } = await params
  const periodo = new URL(request.url).searchParams.get("periodo")
  if (!periodo || !PERIODO_REGEX.test(periodo)) {
    return NextResponse.json({ message: "Periodo inválido (se espera YYYY-MM)" }, { status: 400 })
  }

  const { desde, hasta } = getArgentinaMonthRangeIso(periodo)
  try {
    const [registrosDiarios, registrosDimms] = await Promise.all([
      aislar(() => listEnergiaDiaria(parqueId, periodo)),
      aislar(() => listRegistrosMedidorPrincipal(parqueId, desde, hasta)),
    ])
    return NextResponse.json({ registrosDiarios, registrosDimms })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: error.message }, { status: 401 })
    }
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "Error al consultar la energía del mes" },
      { status: 500 }
    )
  }
}
