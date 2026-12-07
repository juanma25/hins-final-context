// components/gdcv/GdcvPageHeading.tsx
"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"

import { DashboardDownloadsMenu } from "@/components/layout/DashboardDownloadsMenu"
import { ParqueAccionesMenu } from "@/components/parque-edicion/ParqueAccionesMenu"
import { RoiIncompletoModal } from "@/components/parque-edicion/RoiIncompletoModal"
import { ModelBadge } from "@/components/ui/model-badge"
import { RoiCurrencyTabs } from "@/components/ui/roi-currency-tabs"
import { TabsForBlocks } from "@/components/ui/tabs-for-blocks"
import type { Parque } from "@/lib/api/types"
import { useDashboardParkName } from "@/hooks/use-dashboard-park-name"

const navTabs = [
  { value: "/gdcv/performance", label: "Performance" },
  {
    value: "/gdcv/roi",
    label: "Retorno de Inversión",
    labelMobile: "ROI",
  },
]

interface GdcvPageHeadingProps {
  /** Spec 016: parque ya resuelto en el servidor y si el usuario puede editarlo. */
  edicion?: { parque: Parque; puedeEditar: boolean; faltantesRoi?: string[] }
}

export function GdcvPageHeading({ edicion }: GdcvPageHeadingProps) {
  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()
  const currency = searchParams.get("currency") ?? "usd"
  const isRoiView = pathname === "/gdcv/roi"
  const gdcvParkNameHook = useDashboardParkName("Parque GDCV")
  // El nombre del servidor tiene prioridad: el hook no se reconsulta tras router.refresh().
  const gdcvParkName = edicion?.parque.nombreExterno ?? gdcvParkNameHook

  function handleNavChange(path: string) {
    const params = searchParams.toString()
    router.push(params ? `${path}?${params}` : path)
  }

  function handleCurrencyChange(newCurrency: string) {
    const params = new URLSearchParams(searchParams.toString())
    if (newCurrency === "usd") {
      params.delete("currency")
    } else {
      params.set("currency", newCurrency)
    }
    const qs = params.toString()
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }

  return (
    <div className="flex flex-col gap-4 sm:gap-6 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <h1 className="min-w-0 max-w-full text-balance text-3xl font-bold tracking-tight text-foreground md:text-4xl">
          {gdcvParkName}
        </h1>
        <ModelBadge model="GDCV" />
      </div>
      <div className="flex w-full min-w-0 items-center gap-4 sm:w-auto sm:gap-6">
        {isRoiView && (
          <RoiCurrencyTabs
            value={currency}
            onValueChange={handleCurrencyChange}
          />
        )}
        <TabsForBlocks
          width="fill"
          className="min-w-0 flex-1 sm:flex-initial"
          tabs={navTabs}
          value={pathname}
          onValueChange={handleNavChange}
        />
        <DashboardDownloadsMenu variant="gdcv-agc" />
        {edicion?.puedeEditar && (
          <ParqueAccionesMenu parque={edicion.parque} modelo="GDCV" faltantesRoi={edicion.faltantesRoi} />
        )}
        {edicion && !edicion.puedeEditar && <RoiIncompletoModal faltantes={edicion.faltantesRoi ?? []} />}
      </div>
    </div>
  )
}
