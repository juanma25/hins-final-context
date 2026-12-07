// components/parque-edicion/ParqueAccionesMenu.tsx
"use client"

import { useCallback, useState } from "react"
import { MoreHorizontalIcon, PencilIcon } from "lucide-react"

import { AvisoGuardado } from "@/components/parque-edicion/AvisoGuardado"
import { EditarParqueSheet } from "@/components/parque-edicion/EditarParqueSheet"
import { EditarRoiSheet } from "@/components/parque-edicion/EditarRoiSheet"
import { RoiIncompletoModal } from "@/components/parque-edicion/RoiIncompletoModal"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { Parque } from "@/lib/api/types"

type Panel = "parque" | "roi" | null

interface ParqueAccionesMenuProps {
  parque: Parque
  modelo: "GDD" | "GDCV"
  /** Datos obligatorios del ROI sin cargar: si hay, se muestra un modal que lleva a "Editar ROI". */
  faltantesRoi?: string[]
}

/**
 * Menú "⋯" del encabezado (FR-001/FR-002): solo "Editar Parque" y "Editar ROI".
 * Un solo panel abierto a la vez. "Descargar reportes" queda fuera de alcance.
 */
export function ParqueAccionesMenu({ parque, modelo, faltantesRoi = [] }: ParqueAccionesMenuProps) {
  const [panel, setPanel] = useState<Panel>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const cerrarAviso = useCallback(() => setAviso(null), [])

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-8 shrink-0 shadow-xs"
            aria-label="Acciones del parque"
          >
            <MoreHorizontalIcon className="size-4" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onSelect={() => setPanel("parque")}>
            <PencilIcon aria-hidden />
            Editar Parque
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setPanel("roi")}>
            <PencilIcon aria-hidden />
            Editar ROI
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <RoiIncompletoModal faltantes={faltantesRoi} onEditar={() => setPanel("roi")} />
      <EditarParqueSheet
        parque={parque}
        modelo={modelo}
        open={panel === "parque"}
        onOpenChange={(open) => setPanel(open ? "parque" : null)}
        onGuardado={setAviso}
      />
      <EditarRoiSheet
        parqueId={parque.id}
        modelo={modelo}
        open={panel === "roi"}
        onOpenChange={(open) => setPanel(open ? "roi" : null)}
        onGuardado={setAviso}
      />
      <AvisoGuardado mensaje={aviso} onCerrar={cerrarAviso} />
    </>
  )
}
