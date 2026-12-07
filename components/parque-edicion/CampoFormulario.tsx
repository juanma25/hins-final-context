// components/parque-edicion/CampoFormulario.tsx
import { InfoIcon } from "lucide-react"

import { HinsTooltip } from "@/components/ui/hins-tooltip"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

interface CampoFormularioProps {
  /** `id` del control que contiene `children` (asocia label y error). */
  id: string
  label: string
  /** Texto muted a continuación del label, ej. "(Opcional)". */
  opcional?: boolean
  /** Explicación breve en un tooltip de información (FR-013). */
  ayuda?: string
  error?: string
  className?: string
  children: React.ReactNode
}

export function CampoFormulario({
  id,
  label,
  opcional,
  ayuda,
  error,
  className,
  children,
}: CampoFormularioProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-center gap-1.5">
        <Label htmlFor={id} className="text-sm font-medium text-muted-foreground">
          {label}
          {opcional && <span className="ml-1 font-normal">(Opcional)</span>}
        </Label>
        {ayuda && (
          <HinsTooltip
            trigger={<InfoIcon className="size-3.5 text-muted-foreground" aria-hidden />}
            content={ayuda}
          />
        )}
      </div>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
