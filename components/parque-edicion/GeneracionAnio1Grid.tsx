// components/parque-edicion/GeneracionAnio1Grid.tsx
"use client"

import { InfoIcon } from "lucide-react"

import { HinsTooltip } from "@/components/ui/hins-tooltip"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { formatNumeroEsAr } from "@/lib/numero-es-ar"
import { MESES_CORTOS, totalAnual } from "@/lib/roi-edicion"

interface GeneracionAnio1GridProps {
  /** Valor tipeado por mes calendario (1 = Ene … 12 = Dic). */
  valores: Record<number, string>
  /** Errores por mes (clave `gen-{mes}`). */
  errores: Record<string, string | undefined>
  onChange: (mes: number, valor: string) => void
}

/** Generación estimada del Año 1 (kWh): 12 meses + total anual en vivo (FR-014). */
export function GeneracionAnio1Grid({ valores, errores, onChange }: GeneracionAnio1GridProps) {
  return (
    <section className="flex flex-col gap-3" aria-labelledby="roi-generacion-titulo">
      <div className="flex items-start justify-between gap-3">
        <h3 id="roi-generacion-titulo" className="text-sm font-semibold">
          Generación estimada Año 1 (kWh)
          <span className="block font-normal text-muted-foreground">(Opcional)</span>
        </h3>
        <div className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <HinsTooltip
            trigger={<InfoIcon className="size-3.5" aria-hidden />}
            content="Energía estimada mes a mes para los primeros 12 meses desde el inicio de operaciones. Es la base de las proyecciones."
          />
          <span aria-live="polite" className="text-right">
            {formatNumeroEsAr(totalAnual(valores))}
            <span className="block">kWh/año</span>
          </span>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-x-3 gap-y-3">
        {MESES_CORTOS.map((etiqueta, i) => {
          const mes = i + 1
          const error = errores[`gen-${mes}`]
          const id = `roi-gen-${mes}`
          return (
            <div key={mes} className="flex flex-col gap-1">
              <Label htmlFor={id} className="text-xs text-muted-foreground">
                {etiqueta}
              </Label>
              <Input
                id={id}
                inputMode="decimal"
                value={valores[mes] ?? ""}
                onChange={(e) => onChange(mes, e.target.value)}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${id}-error` : undefined}
              />
              {error && (
                <p id={`${id}-error`} className="text-xs text-destructive">
                  {error}
                </p>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
