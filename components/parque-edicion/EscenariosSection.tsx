// components/parque-edicion/EscenariosSection.tsx
"use client"

import { useState } from "react"
import { ChevronDownIcon, InfoIcon } from "lucide-react"

import { HinsTooltip } from "@/components/ui/hins-tooltip"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { InputConUnidad } from "@/components/ui/input-con-unidad"
import {
  NOMBRE_BACKEND,
  resumenEscenarios,
  type EscenarioFormValor,
  type NombreEscenario,
} from "@/lib/roi-edicion"
import { cn } from "@/lib/utils"

const ORDEN: NombreEscenario[] = ["optimista", "base", "conservador"]

interface EscenariosSectionProps {
  valores: Record<NombreEscenario, EscenarioFormValor>
  /** Errores por celda (claves `esc-{nombre}-{tarifa|pvsyst}`). */
  errores: Record<string, string | undefined>
  onChange: (nombre: NombreEscenario, campo: keyof EscenarioFormValor, valor: string) => void
}

/** Escenarios de proyección: colapsable con resumen de una línea y tabla editable (FR-015). */
export function EscenariosSection({ valores, errores, onChange }: EscenariosSectionProps) {
  const [abierto, setAbierto] = useState(false)

  return (
    <Collapsible open={abierto} onOpenChange={setAbierto} className="flex flex-col gap-2">
      <div className="flex items-start gap-2">
        <CollapsibleTrigger
          className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg border border-input px-3 py-2 text-left outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-controls="roi-escenarios-contenido"
        >
          <span className="min-w-0">
            <span className="block text-sm font-semibold">
              Escenarios de proyección <span className="font-normal text-muted-foreground">(Opcional)</span>
            </span>
            <span className="block truncate text-xs text-muted-foreground">{resumenEscenarios(valores)}</span>
          </span>
          <ChevronDownIcon
            className={cn("size-4 shrink-0 transition-transform", abierto && "rotate-180")}
            aria-hidden
          />
        </CollapsibleTrigger>
        <HinsTooltip
          trigger={<InfoIcon className="mt-3 size-3.5 text-muted-foreground" aria-hidden />}
          content="Variación anual de la tarifa y porcentaje de producción PVsyst para cada escenario de proyección."
        />
      </div>
      <CollapsibleContent id="roi-escenarios-contenido">
        <table className="w-full rounded-lg border border-input text-sm">
          <thead>
            <tr className="text-left text-xs font-normal text-muted-foreground">
              <th scope="col" className="px-3 py-2 font-normal">Escenario</th>
              <th scope="col" className="px-1 py-2 font-normal">Tarifa USD/año</th>
              <th scope="col" className="px-1 py-2 font-normal">Prod. PVsyst</th>
            </tr>
          </thead>
          <tbody>
            {ORDEN.map((clave) => {
              const tarifaError = errores[`esc-${clave}-tarifa`]
              const pvsystError = errores[`esc-${clave}-pvsyst`]
              return (
                <tr key={clave}>
                  <th scope="row" className="px-3 py-1.5 text-left font-medium">
                    {NOMBRE_BACKEND[clave]}
                  </th>
                  <td className="px-1 py-1.5 align-top">
                    <InputConUnidad
                      id={`roi-esc-${clave}-tarifa`}
                      aria-label={`${NOMBRE_BACKEND[clave]}: tarifa USD/año`}
                      value={valores[clave].tarifaPct}
                      onChange={(v) => onChange(clave, "tarifaPct", v)}
                      sufijo="%"
                      error={tarifaError}
                    />
                    {tarifaError && (
                      <p id={`roi-esc-${clave}-tarifa-error`} className="mt-1 text-xs text-destructive">
                        {tarifaError}
                      </p>
                    )}
                  </td>
                  <td className="px-1 py-1.5 align-top">
                    <InputConUnidad
                      id={`roi-esc-${clave}-pvsyst`}
                      aria-label={`${NOMBRE_BACKEND[clave]}: producción PVsyst`}
                      value={valores[clave].pvsystPct}
                      onChange={(v) => onChange(clave, "pvsystPct", v)}
                      sufijo="%"
                      error={pvsystError}
                    />
                    {pvsystError && (
                      <p id={`roi-esc-${clave}-pvsyst-error`} className="mt-1 text-xs text-destructive">
                        {pvsystError}
                      </p>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </CollapsibleContent>
    </Collapsible>
  )
}
