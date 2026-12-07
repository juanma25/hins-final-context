// components/gdcv/GdcvRoiView.tsx
"use client"

import { RoiRealizadoContent } from "@/components/gdd/RoiRealizadoContent"
import { gdcvRoiProjectionData, gdcvRoiProyectado } from "@/data/gdcv-agc-mock"
import type { Parque, RoiRealizado } from "@/lib/api/types"
import type { BloqueIngresos } from "@/lib/ingresos-bloque"

interface GdcvRoiViewProps {
  /** ROI realizado desde ingresos reales (GET /roi/realizado). TIR proyectada y real vienen
   * en `financiero`; payback y escenarios siguen sin dato real y se muestran como no disponibles/estimativos. */
  roi: BloqueIngresos<RoiRealizado>
  /** Monto invertido y plazo cargados en el parque. */
  parque?: Pick<Parque, "montoInvertidoUsd" | "plazoProyectoAnios">
}

export function GdcvRoiView({ roi, parque }: GdcvRoiViewProps) {
  return (
    <RoiRealizadoContent
      roi={roi}
      proyectadoData={gdcvRoiProyectado}
      proyeccionMock={gdcvRoiProjectionData}
      parque={parque}
    />
  )
}
