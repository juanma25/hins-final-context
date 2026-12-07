// components/parque-edicion/EditarRoiSheet.tsx
"use client"

import { useEffect, useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { TriangleAlertIcon } from "lucide-react"

import { guardarRoiAction } from "@/app/actions/parque-edicion"
import { CampoFormulario } from "@/components/parque-edicion/CampoFormulario"
import { EscenariosSection } from "@/components/parque-edicion/EscenariosSection"
import { GeneracionAnio1Grid } from "@/components/parque-edicion/GeneracionAnio1Grid"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { InputConUnidad } from "@/components/ui/input-con-unidad"
import { ModelBadge } from "@/components/ui/model-badge"
import { Separator } from "@/components/ui/separator"
import { Sheet, SheetContent } from "@/components/ui/sheet"
import { SheetOpsHeader, SheetOpsScroll } from "@/components/ui/sheet-ops"
import { Skeleton } from "@/components/ui/skeleton"
import type {
  EscenarioProyeccion,
  GeneracionEstimadaMes,
  GuardarRoiPayload,
  GuardarRoiResult,
  Parque,
} from "@/lib/api/types"
import { getArgentinaTodayIso } from "@/lib/argentina-day-range"
import { formatNumeroEsAr, parseNumeroEsAr } from "@/lib/numero-es-ar"
import { MESES, desdeInicioOperaciones } from "@/lib/parque-edicion"
import {
  diffEscenarios,
  diffGeneracion,
  diffRoiParque,
  estaEnOperacion,
  omUsdPorKwpATotal,
  roiAFormState,
  validarRoiForm,
  type RoiFormState,
} from "@/lib/roi-edicion"
import { SHEET_OPS_FOOTER, sheetContentClassName } from "@/lib/sheet-layout"
import { cn } from "@/lib/utils"

interface DatosEdicionRoi {
  parque: Parque
  generacion: GeneracionEstimadaMes[]
  escenarios: EscenarioProyeccion[]
}

type Carga =
  | { estado: "cargando" }
  | { estado: "error"; mensaje: string }
  | { estado: "ok"; datos: DatosEdicionRoi }

interface EditarRoiSheetProps {
  parqueId: string
  modelo: "GDD" | "GDCV"
  open: boolean
  onOpenChange: (open: boolean) => void
  onGuardado: (mensaje: string) => void
}

export function EditarRoiSheet(props: EditarRoiSheetProps) {
  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className={sheetContentClassName("notifications")}
        onOpenAutoFocus={(event) => {
          // El contenido carga de forma asíncrona: el foco inicial queda en el panel, no en "cerrar".
          event.preventDefault()
          ;(event.currentTarget as HTMLElement).focus()
        }}
      >
        {props.open && <CargadorRoi {...props} />}
      </SheetContent>
    </Sheet>
  )
}

function CargadorRoi(props: EditarRoiSheetProps) {
  const [intento, setIntento] = useState(0)
  return <ContenidoRoi key={intento} {...props} onReintentar={() => setIntento((n) => n + 1)} />
}

function ContenidoRoi({
  parqueId,
  modelo,
  onOpenChange,
  onGuardado,
  onReintentar,
}: EditarRoiSheetProps & { onReintentar: () => void }) {
  const [carga, setCarga] = useState<Carga>({ estado: "cargando" })

  useEffect(() => {
    let cancelado = false
    fetch(`/api/parques/${parqueId}/edicion-roi`)
      .then(async (res) => {
        const data = await res.json().catch(() => null)
        if (!res.ok) throw new Error(data?.message ?? "No se pudieron cargar los datos de ROI")
        return data as DatosEdicionRoi
      })
      .then((datos) => {
        if (!cancelado) setCarga({ estado: "ok", datos })
      })
      .catch((error: unknown) => {
        if (!cancelado) {
          setCarga({
            estado: "error",
            mensaje: error instanceof Error ? error.message : "No se pudieron cargar los datos de ROI",
          })
        }
      })
    return () => {
      cancelado = true
    }
  }, [parqueId])

  return (
    <>
      <SheetOpsHeader title="Editar datos de ROI" variant="detail" />
      {carga.estado === "cargando" && (
        <SheetOpsScroll className="flex flex-col gap-4" >
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-24 w-full" />
        </SheetOpsScroll>
      )}
      {carga.estado === "error" && (
        <SheetOpsScroll className="flex flex-col gap-3">
          <p role="alert" className="text-sm text-destructive">
            {carga.mensaje}
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onReintentar}>
              Reintentar
            </Button>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cerrar
            </Button>
          </div>
        </SheetOpsScroll>
      )}
      {carga.estado === "ok" && (
        <FormularioRoi datos={carga.datos} modelo={modelo} onOpenChange={onOpenChange} onGuardado={onGuardado} />
      )}
    </>
  )
}

const ETIQUETA_SECCION: Record<keyof GuardarRoiResult["secciones"], string> = {
  parque: "Datos financieros",
  generacion: "Generación estimada",
  escenarios: "Escenarios de proyección",
}

function FormularioRoi({
  datos,
  modelo,
  onOpenChange,
  onGuardado,
}: {
  datos: DatosEdicionRoi
  modelo: "GDD" | "GDCV"
  onOpenChange: (open: boolean) => void
  onGuardado: (mensaje: string) => void
}) {
  const router = useRouter()
  const { parque } = datos
  const kwp = parque.potenciaTotalKwp
  const inicial = useMemo(() => roiAFormState(parque, datos.generacion, datos.escenarios), [parque, datos.generacion, datos.escenarios])
  const [form, setForm] = useState<RoiFormState>(inicial)
  const [intentado, setIntentado] = useState(false)
  const [erroresGuardado, setErroresGuardado] = useState<string[]>([])
  const [seccionesOk, setSeccionesOk] = useState<ReadonlySet<string>>(new Set())
  const [pendiente, startTransition] = useTransition()

  const errores = validarRoiForm(form, kwp)
  const hayErrores = Object.keys(errores).length > 0
  const payload: GuardarRoiPayload = {}
  const diffParque = diffRoiParque(inicial, form, kwp)
  if (Object.keys(diffParque).length > 0 && !seccionesOk.has("parque")) payload.parque = diffParque
  const inicioOperaciones = parque.inicioOperaciones ?? parque.fechaPuestaEnMarcha.slice(0, 7)
  const diffGen = diffGeneracion(inicial, form, inicioOperaciones)
  if ((diffGen.upsert.length > 0 || diffGen.borrar.length > 0) && !seccionesOk.has("generacion")) {
    payload.generacion = diffGen
  }
  // Escenarios: los que faltan se crean con los valores de la grilla (R9), pero crear solo los
  // valores por defecto no cuenta como cambio del usuario: viaja junto a otros cambios.
  const diffEsc = diffEscenarios(datos.escenarios, inicial, form)
  const hayOtrosCambios = payload.parque !== undefined || payload.generacion !== undefined
  if (!seccionesOk.has("escenarios") && (diffEsc.editado || (diffEsc.crear.length > 0 && hayOtrosCambios))) {
    payload.escenarios = { crear: diffEsc.crear, actualizar: diffEsc.actualizar }
  }
  const hayCambios = Object.keys(payload).length > 0
  const mostrar = (clave: string) => (intentado ? errores[clave] : undefined)

  const { mes, anio } = desdeInicioOperaciones(inicioOperaciones)
  const enOperacion = estaEnOperacion(inicioOperaciones, getArgentinaTodayIso())
  const omUsd = parseNumeroEsAr(form.omUsdPorKwp)
  const omTotalAnual = typeof omUsd === "number" ? omUsdPorKwpATotal(omUsd, kwp) : null

  function set<K extends keyof RoiFormState>(campo: K, valor: RoiFormState[K]) {
    setForm((f) => ({ ...f, [campo]: valor }))
    setErroresGuardado([])
  }

  function guardar() {
    setIntentado(true)
    if (hayErrores || !hayCambios) return
    startTransition(async () => {
      const result = await guardarRoiAction(parque.id, payload)
      const hechas = new Set(seccionesOk)
      const fallos: string[] = []
      for (const [clave, estado] of Object.entries(result.secciones)) {
        if (estado === "ok") hechas.add(clave)
        else if (estado) fallos.push(`${ETIQUETA_SECCION[clave as keyof typeof ETIQUETA_SECCION]}: ${estado}`)
      }
      setSeccionesOk(hechas)
      if (result.ok) {
        onOpenChange(false)
        onGuardado("Datos de ROI actualizados")
        router.refresh()
        return
      }
      setErroresGuardado(fallos)
    })
  }

  return (
    <>
      <SheetOpsScroll className="flex flex-col gap-5">
        <div className="flex flex-col gap-1 rounded-xl bg-muted p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-sm font-semibold">{parque.nombreExterno ?? "Parque"}</span>
            <ModelBadge model={modelo} />
          </div>
          <span className="text-xs text-muted-foreground">
            Inicio: {MESES[mes - 1]} {anio} · Potencia instalada: {formatNumeroEsAr(kwp)} kWp
          </span>
        </div>

        {enOperacion && (
          <Alert variant="warning" role="status">
            <TriangleAlertIcon aria-hidden />
            <AlertTitle>Parque en operación</AlertTitle>
            <AlertDescription>Modificar estos valores recalculará los datos financieros del parque.</AlertDescription>
          </Alert>
        )}

        <div className="grid grid-cols-2 gap-3">
          <CampoFormulario id="roi-monto" label="Monto Total Invertido" error={mostrar("monto")}>
            <InputConUnidad
              id="roi-monto"
              value={form.montoUsd}
              onChange={(v) => set("montoUsd", v)}
              prefijo="u$s"
              error={mostrar("monto")}
            />
          </CampoFormulario>
          <CampoFormulario
            id="roi-plazo"
            label="Plazo del proyecto"
            ayuda="Duración total del proyecto en años enteros (1 a 100) sobre la que se proyecta el retorno."
            error={mostrar("plazo")}
          >
            <InputConUnidad
              id="roi-plazo"
              value={form.plazoAnios}
              onChange={(v) => set("plazoAnios", v)}
              sufijo="años"
              inputMode="numeric"
              error={mostrar("plazo")}
            />
          </CampoFormulario>
        </div>

        <Separator />

        <section className="flex flex-col gap-3" aria-labelledby="roi-om-titulo">
          <h3 id="roi-om-titulo" className="text-sm font-semibold">
            Costos operativos (O&amp;M) <span className="font-normal text-muted-foreground">(Opcional)</span>
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <CampoFormulario
              id="roi-om"
              label="Costo anual"
              ayuda="Costo anual de operación y mantenimiento por kWp instalado. Se guarda como total anual en USD."
              error={mostrar("om")}
            >
              <InputConUnidad
                id="roi-om"
                value={form.omUsdPorKwp}
                onChange={(v) => set("omUsdPorKwp", v)}
                sufijo="u$s/kWp"
                disabled={!(kwp > 0)}
                error={mostrar("om")}
              />
            </CampoFormulario>
            <CampoFormulario id="roi-om-incremento" label="Incremento anual" error={mostrar("omIncremento")}>
              <InputConUnidad
                id="roi-om-incremento"
                value={form.omIncrementoPct}
                onChange={(v) => set("omIncrementoPct", v)}
                sufijo="%"
                error={mostrar("omIncremento")}
              />
            </CampoFormulario>
          </div>
          {omTotalAnual !== null && (
            <p className="text-xs text-muted-foreground">
              Equivale a u$s {formatNumeroEsAr(omTotalAnual)}/año con la capacidad actual.
            </p>
          )}
        </section>

        <Separator />

        <GeneracionAnio1Grid
          valores={form.generacion}
          errores={intentado ? errores : {}}
          onChange={(mes, valor) => set("generacion", { ...form.generacion, [mes]: valor })}
        />

        <CampoFormulario id="roi-degradacion" label="Degradación anual" error={mostrar("degradacion")}>
          <InputConUnidad
            id="roi-degradacion"
            value={form.degradacionPct}
            onChange={(v) => set("degradacionPct", v)}
            sufijo="%"
            className="max-w-40"
            error={mostrar("degradacion")}
          />
        </CampoFormulario>

        <Separator />

        <EscenariosSection
          valores={form.escenarios}
          errores={intentado ? errores : {}}
          onChange={(nombre, campo, valor) =>
            set("escenarios", { ...form.escenarios, [nombre]: { ...form.escenarios[nombre], [campo]: valor } })
          }
        />
      </SheetOpsScroll>

      <div className={cn(SHEET_OPS_FOOTER, "flex flex-col gap-3")}>
        {erroresGuardado.length > 0 && (
          <ul role="alert" className="flex flex-col gap-1 text-sm text-destructive">
            {erroresGuardado.map((mensaje) => (
              <li key={mensaje}>{mensaje}</li>
            ))}
          </ul>
        )}
        <div className="flex justify-start gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pendiente}>
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={guardar}
            disabled={!hayCambios || (intentado && hayErrores) || pendiente}
          >
            {pendiente ? "Guardando…" : "Guardar cambios"}
          </Button>
        </div>
      </div>
    </>
  )
}
