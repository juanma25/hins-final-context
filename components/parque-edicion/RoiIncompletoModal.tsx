// components/parque-edicion/RoiIncompletoModal.tsx
"use client"

import { useState } from "react"
import { PencilIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface RoiIncompletoModalProps {
  /** Nombres de los datos obligatorios sin cargar (ver `datosRoiFaltantes`). */
  faltantes: string[]
  /** Si se pasa, el botón lleva directo a "Editar ROI"; sin él solo se informa. */
  onEditar?: () => void
}

/** Modal que informa que el ROI no puede calcularse y, si se puede, lleva a editar los datos. */
export function RoiIncompletoModal({ faltantes, onEditar }: RoiIncompletoModalProps) {
  const [open, setOpen] = useState(faltantes.length > 0)

  if (faltantes.length === 0) return null

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Faltan datos para calcular el retorno de inversión</DialogTitle>
          <DialogDescription>
            {onEditar
              ? `Este parque no tiene cargado: ${faltantes.join(" y ")}. Hacé clic en "Editar datos de ROI" para completarlos ahora.`
              : `Este parque no tiene cargado: ${faltantes.join(" y ")}. Pedile a un administrador que los complete.`}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              {onEditar ? "Ahora no" : "Entendido"}
            </Button>
          </DialogClose>
          {onEditar && (
            <Button
              type="button"
              onClick={() => {
                setOpen(false)
                onEditar()
              }}
            >
              <PencilIcon aria-hidden />
              Editar datos de ROI
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
