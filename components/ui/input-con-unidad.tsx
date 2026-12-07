// components/ui/input-con-unidad.tsx
import * as React from "react"

import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

interface InputConUnidadProps
  extends Omit<React.ComponentProps<"input">, "onChange" | "value" | "prefix"> {
  id: string
  value: string
  onChange: (valor: string) => void
  /** Texto fijo a la izquierda, dentro del borde (ej. "u$s"). */
  prefijo?: string
  /** Texto fijo a la derecha, dentro del borde (ej. "kWp", "%", "años", "u$s/kWp"). */
  sufijo?: string
  /** Mensaje de error: marca el campo inválido y lo vincula con `${id}-error`. */
  error?: string
}

/** Input numérico con unidad visible al costado (patrón compartido de los formularios de edición). */
export function InputConUnidad({
  id,
  value,
  onChange,
  prefijo,
  sufijo,
  error,
  className,
  disabled,
  ...props
}: InputConUnidadProps) {
  return (
    <div className="relative flex items-center">
      {prefijo && (
        <span
          className="pointer-events-none absolute left-2.5 text-sm text-muted-foreground"
          aria-hidden
        >
          {prefijo}
        </span>
      )}
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        inputMode="decimal"
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn(prefijo && "pl-10", sufijo && "pr-12", className)}
        {...props}
      />
      {sufijo && (
        <span
          className="pointer-events-none absolute right-2.5 text-xs text-muted-foreground"
          aria-hidden
        >
          {sufijo}
        </span>
      )}
    </div>
  )
}
