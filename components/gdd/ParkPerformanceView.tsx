// components/gdd/ParkPerformanceView.tsx
"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui/button"
import { ConsumptionHistoryTable } from "@/components/gdd/ConsumptionHistoryTable"
import { DailyEnergyTotalsBlock } from "@/components/charts/DailyEnergyTotalsBlock"
import { MonthlyEnergyBlock } from "@/components/charts/MonthlyEnergyBlock"
import { ParkEnergyBarChart } from "@/components/charts/ParkEnergyBarChart"
import { CHART_RANGE_TABS } from "@/components/gdd/chart-range-options"
import { CardWithResponsiveTabs } from "@/components/ui/card-with-responsive-tabs"
import { ParkDetailsCard } from "@/components/ui/park-details-card"
import { rutaFotoParque } from "@/lib/foto-parque"
import { GDD_PERFORMANCE_TOP_ROW_GRID } from "@/components/ui/performance-placeholder-card"
import { KpiPrimary } from "@/components/ui/kpi-primary"
import { KpiSecondary } from "@/components/ui/kpi-secondary"
import { energiaComparativaChartConfig } from "@/data/chart-config"
import { gddParkDetails } from "@/data/gdd-performance-mock"
import { BloqueConError } from "@/components/ingresos/BloqueConError"
import { IngresosIncompletosAlert } from "@/components/ingresos/IngresosIncompletosAlert"
import { UltimaActualizacion } from "@/components/ingresos/UltimaActualizacion"
import type { BloqueIngresos } from "@/lib/ingresos-bloque"
import {
  energiaAcumuladaFromBloque,
  ingresosMesCardFromBloque,
  tarifaCardFromBloque,
} from "@/lib/ingresos-kpis"
import { ingresosMensualesPorPeriodo } from "@/lib/ingresos-series"
import { toDateKey } from "@/data/gdcv-daily-mock"
import { getMonthNameEs } from "@/lib/format-periodo"
import {
  getGenerationHistoryRows,
  getMonthlyGenerationTotal,
  getMonthlySparklinePoints,
  getRegistroDelMesActual,
} from "@/lib/park-energy-series"
import {
  buildComparativaGeneracionMesActual,
  getComparativaGeneracionChartRows,
} from "@/lib/energia-comparativa"
import type { RegistroDimmsMesActual, RegistroDimmsPorPeriodo } from "@/lib/energia-comparativa"
import { parqueToDetailsMetrics } from "@/lib/park-details-metrics"
import type {
  KpisIngresos,
  Parque,
  ResumenIngresos,
  RegistroEnergiaDia,
  RegistroEnergiaDiario,
  RegistroEnergiaMensual,
  RegistroMedidorPrincipal,
} from "@/lib/api/types"
import type { ChartRangeChip } from "@/types/chart-range"
import { DollarSignIcon, ZapIcon } from "lucide-react"

type DailyEnergiaResult =
  | { key: string; status: "ok"; registros: RegistroEnergiaDia[]; registrosDimms: RegistroMedidorPrincipal[] }
  | { key: string; status: "error" }

interface ParkPerformanceViewProps {
  /** Parque real — las métricas de ParkDetailsCard se derivan de acá. */
  parque: Parque
  /**
   * Registros reales de energía mensual (GET /parques/{id}/energia), usados
   * por 6M/1A/TODO y por 1M (registro del mes calendario actual dentro de
   * esta misma serie — ver specs/004-daily-monthly-energy-view).
   * `null` = la consulta falló (estado de error, distinto de lista vacía = sin datos).
   */
  registrosEnergia: RegistroEnergiaMensual[] | null
  /**
   * Registros diarios reales del mes actual (GET /parques/{id}/energia?periodo=YYYY-MM),
   * usados por la card destacada "Generada en [mes]". `null` = falló la carga.
   * El texto comparativo ("X kWh desde el Inicio") sigue mock por excepción documentada
   * — no hay endpoint de acumulado histórico (ver specs/003-monthly-generation-kpi).
   */
  registrosEnergiaDiaria: RegistroEnergiaDiario[] | null
  /** Mes consultado para registrosEnergiaDiaria, formato "YYYY-MM" — resuelto en el servidor. */
  periodoActual: string
  /**
   * Estado de la consulta al medidor principal (DIMMs) para `periodoActual` —
   * fuente principal de la comparativa de la card KPI. Ver
   * specs/012-comparativa-dimms-huawei.
   */
  registroDimmsMesActual: RegistroDimmsMesActual
  /**
   * Registros crudos del medidor principal de todo `periodoActual` — fuente de
   * las barras por día de 1M (specs/017-energia-nominal-barras-mes). `null` =
   * falló la consulta; `[]` = sin medidor o sin registros.
   */
  registrosDimmsMesDetalle: RegistroMedidorPrincipal[] | null
  /**
   * Consolidados DIMMs por mes, uno por período visible en el rango de
   * gráfico (6M/1A) — fuente principal de la comparativa del gráfico.
   */
  registrosDimmsPorRango: RegistroDimmsPorPeriodo[]
  /** KPIs de ingresos por inyección del mes en curso (alcance PARQUE). Falla aislada: no tumba la pantalla. */
  ingresosKpis: BloqueIngresos<KpisIngresos>
  /** Ingresos por inyección por mes (alcance PARQUE) para el Historial de Generación. */
  ingresosMensuales: BloqueIngresos<ResumenIngresos>
}

export function ParkPerformanceView({
  parque,
  registrosEnergia,
  registrosEnergiaDiaria,
  periodoActual,
  registroDimmsMesActual,
  registrosDimmsMesDetalle,
  registrosDimmsPorRango,
  ingresosKpis,
  ingresosMensuales,
}: ParkPerformanceViewProps) {
  const router = useRouter()
  const today = useMemo(() => new Date(), [])
  const [period, setPeriod] = useState<ChartRangeChip>("6m")
  const [activeDay, setActiveDay] = useState<Date>(today)
  const [dailyEnergia, setDailyEnergia] = useState<DailyEnergiaResult | null>(null)
  const dailyEnergiaKey = `${parque.id}:${toDateKey(activeDay)}`
  const isDailyLoading = period === "1d" && dailyEnergia?.key !== dailyEnergiaKey

  const registroMesActual = useMemo(
    () => getRegistroDelMesActual(registrosEnergia ?? [], periodoActual),
    [registrosEnergia, periodoActual]
  )

  const energiaLoadFailed = registrosEnergia === null

  const comparativaMesActual = useMemo(
    () =>
      buildComparativaGeneracionMesActual(
        periodoActual,
        registroDimmsMesActual.status === "ok" ? registroDimmsMesActual.registro : null,
        registroMesActual
      ),
    [periodoActual, registroDimmsMesActual, registroMesActual]
  )

  const dimmsMesActualNoDisponible = registroDimmsMesActual.status === "error"

  const comparativaChartRows = useMemo(
    () => getComparativaGeneracionChartRows(registrosDimmsPorRango, registrosEnergia ?? []),
    [registrosDimmsPorRango, registrosEnergia]
  )

  const dimmsRangoNoDisponible =
    registrosDimmsPorRango.length > 0 && registrosDimmsPorRango.every((r) => r.dato === null)

  const comparativeChartData = useMemo(() => {
    if (period === "1d" || registrosEnergia === null) {
      return []
    }
    const slice = period === "6m" ? -6 : period === "1a" ? -12 : undefined
    return slice ? comparativaChartRows.slice(slice) : comparativaChartRows
  }, [period, registrosEnergia, comparativaMesActual, comparativaChartRows])

  const generationHistoryRows = useMemo(
    () =>
      getGenerationHistoryRows(
        registrosEnergia ?? [],
        ingresosMensuales.status === "ok"
          ? ingresosMensualesPorPeriodo(ingresosMensuales.data.items)
          : ingresosMensuales.status === "vacio"
            ? new Map()
            : null
      ),
    [registrosEnergia, ingresosMensuales]
  )

  const ingresosCard = ingresosMesCardFromBloque(ingresosKpis)
  const tarifaCard = tarifaCardFromBloque(ingresosKpis)
  const cobertura = ingresosKpis.status === "ok" ? ingresosKpis.data.cobertura : null

  const monthlyGenerationFailed = registrosEnergiaDiaria === null

  const monthlyGenerationTotal = useMemo(
    () => getMonthlyGenerationTotal(registrosEnergiaDiaria ?? []),
    [registrosEnergiaDiaria]
  )

  const monthlySparklinePoints = useMemo(
    () => getMonthlySparklinePoints(registrosEnergiaDiaria ?? []),
    [registrosEnergiaDiaria]
  )

  useEffect(() => {
    if (period !== "1d") return

    const controller = new AbortController()
    const key = dailyEnergiaKey

    fetch(`/api/parques/${parque.id}/energia-dia?periodo=${toDateKey(activeDay)}`, {
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error("Falla al consultar la energía del día")
        return response.json() as Promise<{
          registros: RegistroEnergiaDia[]
          registrosDimms: RegistroMedidorPrincipal[]
        }>
      })
      .then(({ registros, registrosDimms }) => setDailyEnergia({ key, status: "ok", registros, registrosDimms }))
      .catch((error) => {
        if (error instanceof DOMException && error.name === "AbortError") return
        setDailyEnergia({ key, status: "error" })
      })

    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dailyEnergiaKey deriva de activeDay/parque.id, ya listados
  }, [period, activeDay, parque.id])

  return (
    <div className="flex flex-1 flex-col gap-4 sm:gap-6">
      {ingresosKpis.status === "error" && <BloqueConError titulo="los ingresos por inyección" />}
      <IngresosIncompletosAlert cobertura={cobertura} />
      <UltimaActualizacion ultimoIngresoCalculadoEn={cobertura?.ultimoIngresoCalculadoEn} />
      <div className={GDD_PERFORMANCE_TOP_ROW_GRID}>
        <ParkDetailsCard
          imageSrc={rutaFotoParque(parque.id, parque.fotoUrl) ?? gddParkDetails.imageSrc}
          imageFallbackSrc={gddParkDetails.imageSrc}
          imageAlt={gddParkDetails.imageAlt}
          metrics={parqueToDetailsMetrics(parque)}
          className="h-full"
        />
        <CardWithResponsiveTabs
          title="Energía Generada del Parque"
          tabs={CHART_RANGE_TABS}
          activeTab={period}
          defaultTab="6m"
          onTabChange={(v) => setPeriod(v as ChartRangeChip)}
          className="h-full"
        >
          {period === "1d" ? (
            isDailyLoading ? (
              <div className="flex min-h-[300px] w-full flex-1 items-center justify-center">
                <p className="text-sm text-muted-foreground">Cargando…</p>
              </div>
            ) : dailyEnergia?.status === "error" ? (
              <div className="flex min-h-[300px] w-full flex-1 flex-col items-center justify-center gap-3 text-center">
                <p className="text-sm text-muted-foreground">
                  No se pudo cargar la energía del día.
                </p>
                <Button variant="outline" size="sm" onClick={() => setActiveDay(new Date(activeDay))}>
                  Reintentar
                </Button>
              </div>
            ) : (
              <div className="min-h-[300px] w-full flex-1">
                <DailyEnergyTotalsBlock
                  activeDay={activeDay}
                  today={today}
                  onActiveDayChange={setActiveDay}
                  registros={dailyEnergia?.status === "ok" ? dailyEnergia.registros : []}
                  registrosDimms={dailyEnergia?.status === "ok" ? dailyEnergia.registrosDimms : []}
                  className="h-full min-h-[300px]"
                />
              </div>
            )
          ) : period === "1m" ? (
            <MonthlyEnergyBlock
              parqueId={parque.id}
              today={today}
              periodoActual={periodoActual}
              registrosDiariosActual={registrosEnergiaDiaria}
              registrosDimmsActual={registrosDimmsMesDetalle}
              className="h-full min-h-[300px]"
            />
          ) : energiaLoadFailed ? (
            <div className="flex min-h-[300px] w-full flex-1 flex-col items-center justify-center gap-3 text-center">
              <p className="text-sm text-muted-foreground">
                No se pudo cargar la energía del parque.
              </p>
              <Button variant="outline" size="sm" onClick={() => router.refresh()}>
                Reintentar
              </Button>
            </div>
          ) : comparativeChartData.length === 0 ? (
            <div className="flex min-h-[300px] w-full flex-1 items-center justify-center">
              <p className="text-sm text-muted-foreground">
                Sin registros de energía para este período.
              </p>
            </div>
          ) : (
            <div className="min-h-[300px] w-full flex-1">
              {dimmsRangoNoDisponible && (
                <p className="mb-2 text-xs text-muted-foreground">
                  Medidor principal no disponible para este rango — mostrando solo FusionSolar.
                </p>
              )}
              <ParkEnergyBarChart
                variant="comparative"
                data={comparativeChartData}
                chartConfig={energiaComparativaChartConfig}
                className="h-full min-h-[300px]"
              />
            </div>
          )}
        </CardWithResponsiveTabs>

        <div className="flex h-full flex-col gap-4 sm:gap-6">
          <KpiPrimary
            icon={ZapIcon}
            label={`Generada en ${getMonthNameEs(periodoActual)}`}
            value={
              comparativaMesActual.dimmsKwh === null
                ? "—"
                : comparativaMesActual.dimmsKwh.toLocaleString("es-AR", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })
            }
            unit="kWh"
            primaryUnavailable={registroDimmsMesActual.status !== "ok"}
            comparativeLabel="FusionSolar"
            comparativeValue={
              monthlyGenerationFailed
                ? undefined
                : monthlyGenerationTotal.toLocaleString("es-AR", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })
            }
            delta={
              dimmsMesActualNoDisponible
                ? "No se pudo cargar el medidor principal"
                : registroDimmsMesActual.status === "sin-medidor"
                  ? "Parque sin medidor principal"
                  : monthlyGenerationFailed
                    ? "No se pudo cargar este mes"
                    : energiaAcumuladaFromBloque(ingresosKpis)
            }
            sparklineData={monthlyGenerationFailed ? [] : monthlySparklinePoints}
          />

          <div className="grid flex-1 grid-cols-2 gap-4 sm:gap-6">
            <KpiSecondary
              icon={DollarSignIcon}
              label={ingresosCard.label}
              value={ingresosCard.value}
              delta={ingresosCard.delta}
            />
            <KpiSecondary
              icon={DollarSignIcon}
              label={tarifaCard.label}
              value={tarifaCard.value}
              delta={tarifaCard.delta}
              infoTooltip={{ content: "Ver tarifas vigentes", href: "#" }}
            />
          </div>
        </div>
      </div>

      <ConsumptionHistoryTable data={generationHistoryRows} />
    </div>
  )
}
