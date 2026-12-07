// components/parque-edicion/FotoParqueField.tsx
"use client"

import { useEffect, useRef, useState } from "react"
import { CameraIcon, ImageIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { ModelBadge } from "@/components/ui/model-badge"
import { TIPOS_FOTO_PERMITIDOS, rutaFotoParque, validarArchivoFoto } from "@/lib/foto-parque"

interface FotoParqueFieldProps {
  parqueId: string
  nombre: string
  modelo: "GDD" | "GDCV"
  /** `fotoUrl` vigente del parque (ruta con `?v=`) o null si no tiene. */
  fotoUrl: string | null | undefined
  /** Archivo nuevo elegido y ya validado, o null. */
  archivo: File | null
  onArchivoChange: (archivo: File | null) => void
  disabled?: boolean
}

/** Tarjeta de foto: miniatura, nombre, badge de tipo y botón "Cambiar" con vista previa (FR-008a). */
export function FotoParqueField({
  parqueId,
  nombre,
  modelo,
  fotoUrl,
  archivo,
  onArchivoChange,
  disabled,
}: FotoParqueFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [fallo, setFallo] = useState(false)

  // Libera el object URL al cambiar de archivo o desmontar.
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  function alElegir(event: React.ChangeEvent<HTMLInputElement>) {
    const elegido = event.target.files?.[0]
    event.target.value = ""
    if (!elegido) return
    const mensaje = validarArchivoFoto(elegido)
    if (mensaje) {
      setError(mensaje)
      return
    }
    setError(null)
    setFallo(false)
    setPreview(URL.createObjectURL(elegido))
    onArchivoChange(elegido)
  }

  const src = archivo && preview ? preview : fallo ? null : rutaFotoParque(parqueId, fotoUrl)
  const estado = archivo ? "Foto nueva sin guardar" : fotoUrl ? "Foto cargada" : "Sin foto"

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-3 rounded-xl bg-muted p-3">
        <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-background">
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element -- imagen autenticada y pequeña servida por proxy interno (spec 016, R2)
            <img src={src} alt="Foto del parque" className="size-full object-cover" onError={() => setFallo(true)} />
          ) : (
            <ImageIcon className="size-5 text-muted-foreground" aria-label="Sin foto" />
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold">{nombre}</span>
            <ModelBadge model={modelo} />
          </div>
          <span className="text-xs text-muted-foreground">{estado}</span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0 shadow-xs"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
        >
          <CameraIcon aria-hidden />
          Cambiar
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept={TIPOS_FOTO_PERMITIDOS.join(",")}
          className="sr-only"
          tabIndex={-1}
          aria-label="Elegir foto del parque"
          onChange={alElegir}
        />
      </div>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
