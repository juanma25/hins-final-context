// components/charts/MonthlyEnergyBlock.tsx
"use client"

import { useEffect, useMemo, useState } from "react"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

import { ParkEnergyBarChart } from "@/components/charts/ParkEnergyBarChart"
import { Button } from "@/components/ui/button"
import { DatePicker } from "@/components/ui/date-picker"
import { energiaComparativaChartConfig } from "@/data/chart-config"
import type { RegistroEnergiaDiario, RegistroMedidorPrincipal } from "@/lib/api/types"
import {
  addCalendarMonths,
  formatChartMonthPicker,
  isSameCalendarMonth,
  toPeriodoKey,
} from "@/lib/chart-day-format"
import { buildComparativaGeneracionMensualDiaria } from "@/lib/energia-comparativa"
import { cn } from "@/lib/utils"

function formatKwh(value: number): string {
  return `${value.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kWh`
}

type MesResult =
  | { key: string; status: "ok"; registrosDiarios: RegistroEnergiaDiario[] | null; registrosDimms: RegistroMedidorPrincipal[] | null }
  | { key: string; status: "error" }

export interface MonthlyEnergyBlockProps {
  parqueId: string
  today: Date
  /** Mes en curso "YYYY-MM" resuelto en el servidor — sus datos llegan ya cargados (sin pedido extra). */
  periodoActual: string
  registrosDiariosActual: RegistroEnergiaDiario[] | null
  registrosDimmsActual: RegistroMedidorPrincipal[] | null
  className?: string
}

/**
 * Pestaña 1M: barras por día (medidor principal + FusionSolar) con selector de
 * mes — mismo patrón que la pestaña DIA (DatePicker + flechas). El mes en
 * curso usa los datos del servidor; cualquier otro mes se consulta por
 * `/api/parques/{id}/energia-mes`. Ver specs/017-energia-nominal-barras-mes.
 */
export function MonthlyEnergyBlock({
  parqueId,
  today,
  periodoActual,
  registrosDiariosActual,
  registrosDimmsActual,
  className,
}: MonthlyEnergyBlockProps) {
  const [activeMonth, setActiveMonth] = useState<Date>(() => addCalendarMonths(today, 0))
  const [result, setResult] = useState<MesResult | null>(null)
  const [retryNonce, setRetryNonce] = useState(0)

  const periodo = toPeriodoKey(activeMonth)
  const key = `${parqueId}:${periodo}`
  const isCurrent = periodo === periodoActual
  const isCurrentCalendarMonth = isSameCalendarMonth(activeMonth, today)
  const isLoading = !isCurrent && result?.key !== key

  useEffect(() => {
    if (isCurrent) return
    const controller = new AbortController()

    fetch(`/api/parques/${parqueId}/energia-mes?periodo=${periodo}`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Falla al consultar la energía del mes")
        return response.json() as Promise<{
          registrosDiarios: RegistroEnergiaDiario[] | null
          registrosDimms: RegistroMedidorPrincipal[] | null
        }>
      })
      .then(({ registrosDiarios, registrosDimms }) =>
        setResult({ key, status: "ok", registrosDiarios, registrosDimms })
      )
      .catch((error) => {
        if (error instanceof DOMException && error.name === "AbortError") return
        setResult({ key, status: "error" })
      })

    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key deriva de parqueId/periodo, ya listados
  }, [isCurrent, parqueId, periodo, retryNonce])

  const fuentes = useMemo(() => {
    if (isCurrent) return { diarios: registrosDiariosActual, dimms: registrosDimmsActual, error: false }
    if (result?.key === key && result.status === "ok") {
      return { diarios: result.registrosDiarios, dimms: result.registrosDimms, error: false }
    }
    return { diarios: null, dimms: null, error: result?.key === key && result.status === "error" }
  }, [isCurrent, registrosDiariosActual, registrosDimmsActual, result, key])

  const rows = useMemo(
    () => buildComparativaGeneracionMensualDiaria(periodo, today, fuentes.dimms, fuentes.diarios),
    [periodo, today, fuentes.dimms, fuentes.diarios]
  )
  const hasData = rows.some((row) => row.dimmsKwh !== null || row.huaweiKwh !== null)
  const bothFailed = fuentes.diarios === null && fuentes.dimms === null
  const totalDimms = rows.reduce((sum, row) => sum + (row.dimmsKwh ?? 0), 0)
  const totalHuawei = rows.reduce((sum, row) => sum + (row.huaweiKwh ?? 0), 0)

  function changeMonth(delta: number) {
    const next = addCalendarMonths(activeMonth, delta)
    if (next > today) return
    setActiveMonth(next)
  }

  const prevMonth = addCalendarMonths(activeMonth, -1)
  const nextMonth = addCalendarMonths(activeMonth, 1)

  let body: React.ReactNode
  if (isLoading) {
    body = <Mensaje>Cargando…</Mensaje>
  } else if (fuentes.error || bothFailed) {
    body = (
      <div className="flex h-full min-h-[300px] w-full flex-col items-center justify-center gap-3 text-center">
        <p className="text-sm text-muted-foreground">No se pudo cargar la energía del mes.</p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setResult(null)
            setRetryNonce((n) => n + 1)
          }}
        >
          Reintentar
        </Button>
      </div>
    )
  } else if (!hasData) {
    body = <Mensaje>Sin registros de energía para este mes.</Mensaje>
  } else {
    body = (
      <div className="h-full min-h-[300px] w-full">
        {fuentes.dimms === null && (
          <p className="mb-2 text-xs text-muted-foreground">
            Medidor principal no disponible para este mes — mostrando solo FusionSolar.
          </p>
        )}
        {fuentes.diarios === null && (
          <p className="mb-2 text-xs text-muted-foreground">
            FusionSolar no disponible para este mes — mostrando solo el medidor principal.
          </p>
        )}
        <ParkEnergyBarChart
          variant="comparative"
          daily
          data={rows}
          chartConfig={energiaComparativaChartConfig}
          className="h-full min-h-[300px]"
        />
      </div>
    )
  }

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col gap-4", className)}>
      <div className="flex shrink-0 flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex w-full justify-center md:w-auto md:justify-start">
          <DatePicker
            value={activeMonth}
            onValueChange={(date) => setActiveMonth(addCalendarMonths(date, 0))}
            formatLabel={formatChartMonthPicker}
            disabled={(date) => date > today}
          />
        </div>
        {hasData && !isLoading && (
          <div className="flex w-full flex-wrap items-center justify-center gap-4 md:w-auto md:justify-end">
            {fuentes.dimms !== null && (
              <p className="text-sm font-semibold text-foreground">Medidor principal: {formatKwh(totalDimms)}</p>
            )}
            {fuentes.diarios !== null && (
              <p className="text-sm font-semibold text-foreground">FusionSolar: {formatKwh(totalHuawei)}</p>
            )}
          </div>
        )}
      </div>

      <div className="relative min-h-[300px] flex-1">
        {body}

        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          className="absolute left-3 top-1/2 z-10 -translate-y-1/2"
          onClick={() => changeMonth(-1)}
          aria-label={`Mes anterior, ${formatChartMonthPicker(prevMonth)}`}
        >
          <ChevronLeftIcon aria-hidden />
        </Button>

        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          className="absolute right-3 top-1/2 z-10 -translate-y-1/2"
          onClick={() => changeMonth(1)}
          disabled={isCurrentCalendarMonth}
          aria-label={`Mes siguiente, ${formatChartMonthPicker(nextMonth)}`}
        >
          <ChevronRightIcon aria-hidden />
        </Button>
      </div>
    </div>
  )
}

function Mensaje({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full min-h-[300px] w-full items-center justify-center">
      <p className="text-sm text-muted-foreground">{children}</p>
    </div>
  )
}
