// components/parque-edicion/AvisoGuardado.tsx
"use client"

import { useEffect } from "react"
import { CheckCircle2Icon } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"

const DURACION_MS = 4000

interface AvisoGuardadoProps {
  mensaje: string | null
  onCerrar: () => void
}

/** Confirmación breve y no bloqueante (FR-022). Sin librería de toast (Principio V). */
export function AvisoGuardado({ mensaje, onCerrar }: AvisoGuardadoProps) {
  useEffect(() => {
    if (!mensaje) return
    const id = window.setTimeout(onCerrar, DURACION_MS)
    return () => window.clearTimeout(id)
  }, [mensaje, onCerrar])

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-[60] w-72"
    >
      {mensaje && (
        <Alert variant="success" className="pointer-events-auto shadow-md">
          <CheckCircle2Icon aria-hidden />
          <AlertDescription>{mensaje}</AlertDescription>
        </Alert>
      )}
    </div>
  )
}
