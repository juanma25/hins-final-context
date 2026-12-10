import type {
  ActualizarEscenarioDto,
  CrearEscenarioDto,
  EscenarioProyeccion,
  GeneracionEstimadaMes,
  GuardarRoiPayload,
  GuardarRoiResult,
  Parque,
  RegistroGeneracion,
  UpdateParqueDto,
} from "@/lib/api/types"
import { formatNumeroEsAr, parseNumeroEsAr } from "@/lib/numero-es-ar"

export type NombreEscenario = "optimista" | "base" | "conservador"

export interface EscenarioFormValor {
  tarifaPct: string
  pvsystPct: string
}

/** Valores tal como se tipean en el panel "Editar datos de ROI". */
export interface RoiFormState {
  montoUsd: string
  plazoAnios: string
  /** Costo O&M anual en u$s/kWp (el backend guarda el total anual en USD). */
  omUsdPorKwp: string
  omIncrementoPct: string
  degradacionPct: string
  /** Generación estimada del Año 1 en kWh, por mes calendario (1 = Ene … 12 = Dic). */
  generacion: Record<number, string>
  escenarios: Record<NombreEscenario, EscenarioFormValor>
}

/** Claves: monto, plazo, om, omIncremento, degradacion, `gen-{mes}`, `esc-{nombre}-{tarifa|pvsyst}`. */
export type RoiErrores = Record<string, string>

export const MESES_CORTOS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"] as const

export const ESCENARIOS_DEFAULT: Record<NombreEscenario, EscenarioFormValor> = {
  optimista: { tarifaPct: "2", pvsystPct: "100" },
  base: { tarifaPct: "0", pvsystPct: "90" },
  conservador: { tarifaPct: "-2", pvsystPct: "80" },
}

const NOMBRES_ESCENARIO = ["optimista", "base", "conservador"] as const

/** Nombre con el que cada escenario se guarda en el backend (único por parque). */
export const NOMBRE_BACKEND: Record<NombreEscenario, string> = {
  optimista: "Optimista",
  base: "Base",
  conservador: "Conservador",
}

const ABREVIATURA: Record<NombreEscenario, string> = { optimista: "Opt", base: "Base", conservador: "Cons" }

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

/** Total anual (USD) → u$s/kWp. Sin total o capacidad ≤ 0 → null. */
export function omTotalAUsdPorKwp(total: number | null | undefined, kwp: number): number | null {
  if (total === null || total === undefined || !(kwp > 0)) return null
  return round2(total / kwp)
}

/** u$s/kWp → total anual (USD). Capacidad ≤ 0 → null. */
export function omUsdPorKwpATotal(usdPorKwp: number, kwp: number): number | null {
  if (!(kwp > 0)) return null
  return round2(usdPorKwp * kwp)
}

/**
 * Datos mínimos para calcular el ROI: sin monto invertido (o en 0) y sin plazo la pantalla de
 * Retorno de Inversión no tiene qué mostrar. Devuelve los nombres de lo que falta.
 */
export function datosRoiFaltantes(parque: Pick<Parque, "montoInvertidoUsd" | "plazoProyectoAnios">): string[] {
  const faltantes: string[] = []
  if (!(typeof parque.montoInvertidoUsd === "number" && parque.montoInvertidoUsd > 0)) faltantes.push("monto invertido")
  if (typeof parque.plazoProyectoAnios !== "number") faltantes.push("plazo del proyecto")
  return faltantes
}

/** FR-010: el aviso "Parque en operación" aplica si el inicio es el mes actual o anterior. */
export function estaEnOperacion(inicioOperaciones: string, hoyIso: string): boolean {
  return inicioOperaciones <= hoyIso.slice(0, 7)
}

export interface PeriodoMes {
  anio: number
  mes: number
}

/**
 * Año 1 = los 12 meses que empiezan en el inicio de operaciones (inclusive).
 * Devuelve, por mes calendario (1–12), el (año, mes) real que le corresponde.
 */
export function periodosAnio1(inicioOperaciones: string): Record<number, PeriodoMes> {
  const [anio0, mes0] = inicioOperaciones.split("-").map(Number)
  const periodos: Record<number, PeriodoMes> = {}
  for (let k = 0; k < 12; k++) {
    const indice = mes0 - 1 + k
    const mes = (indice % 12) + 1
    periodos[mes] = { anio: anio0 + Math.floor(indice / 12), mes }
  }
  return periodos
}

function inicioDe(parque: Parque): string {
  return parque.inicioOperaciones ?? parque.fechaPuestaEnMarcha.slice(0, 7)
}

function generacionAFormState(registros: GeneracionEstimadaMes[], inicio: string): Record<number, string> {
  const periodos = periodosAnio1(inicio)
  const estado: Record<number, string> = {}
  for (let mes = 1; mes <= 12; mes++) {
    const { anio } = periodos[mes]
    const registro = registros.find((r) => r.anio === anio && r.mes === mes)
    estado[mes] = registro ? formatNumeroEsAr(registro.energiaKwh) : ""
  }
  return estado
}

/** Total anual en vivo: suma los meses con un número válido (vacíos o inválidos no suman). */
export function totalAnual(generacion: Record<number, string>): number {
  return Object.values(generacion).reduce<number>((acc, texto) => {
    const n = parseNumeroEsAr(texto)
    return typeof n === "number" ? acc + n : acc
  }, 0)
}

export interface DiffGeneracion {
  upsert: RegistroGeneracion[]
  borrar: PeriodoMes[]
}

/** Meses a guardar (nuevos o cambiados) y meses a borrar (tenían valor y se vaciaron). */
export function diffGeneracion(inicial: RoiFormState, actual: RoiFormState, inicioOperaciones: string): DiffGeneracion {
  const periodos = periodosAnio1(inicioOperaciones)
  const diff: DiffGeneracion = { upsert: [], borrar: [] }
  for (let mes = 1; mes <= 12; mes++) {
    if (inicial.generacion[mes] === actual.generacion[mes]) continue
    const n = parseNumeroEsAr(actual.generacion[mes])
    if (n === "invalido") continue
    const { anio } = periodos[mes]
    if (n === null) {
      if (parseNumeroEsAr(inicial.generacion[mes]) !== null) diff.borrar.push({ anio, mes })
    } else {
      diff.upsert.push({ anio, mes, energiaKwh: n })
    }
  }
  return diff
}

export function escenariosAFormState(escenarios: EscenarioProyeccion[]): Record<NombreEscenario, EscenarioFormValor> {
  const estado = structuredClone(ESCENARIOS_DEFAULT)
  for (const clave of NOMBRES_ESCENARIO) {
    const existente = buscarEscenario(escenarios, clave)
    if (existente) {
      estado[clave] = {
        tarifaPct: formatNumeroEsAr(existente.variacionTarifaPct),
        pvsystPct: formatNumeroEsAr(existente.pvsystPct),
      }
    }
  }
  return estado
}

function buscarEscenario(escenarios: EscenarioProyeccion[], clave: NombreEscenario): EscenarioProyeccion | undefined {
  return escenarios.find((e) => e.nombre.trim().toLowerCase() === NOMBRE_BACKEND[clave].toLowerCase())
}

/** Resumen de una línea del colapsable: "Opt 2% / 100% · Base 0% / 90% · Cons -2% / 80%". */
export function resumenEscenarios(escenarios: Record<NombreEscenario, EscenarioFormValor>): string {
  return NOMBRES_ESCENARIO.map((clave) => {
    const { tarifaPct, pvsystPct } = escenarios[clave]
    return `${ABREVIATURA[clave]} ${tarifaPct}% / ${pvsystPct}%`
  }).join(" · ")
}

export interface DiffEscenarios {
  crear: CrearEscenarioDto[]
  actualizar: { id: string; dto: ActualizarEscenarioDto }[]
  /** `true` si el usuario cambió algo (los escenarios por defecto a crear no cuentan como edición). */
  editado: boolean
}

/**
 * Regla única (research R9): cada escenario inexistente por nombre se crea con los valores de la
 * grilla; los existentes se actualizan solo en los campos que cambiaron.
 */
export function diffEscenarios(
  existentes: EscenarioProyeccion[],
  inicial: RoiFormState,
  actual: RoiFormState
): DiffEscenarios {
  const diff: DiffEscenarios = { crear: [], actualizar: [], editado: false }
  for (const clave of NOMBRES_ESCENARIO) {
    const valor = actual.escenarios[clave]
    const tarifa = parseNumeroEsAr(valor.tarifaPct)
    const pvsyst = parseNumeroEsAr(valor.pvsystPct)
    if (typeof tarifa !== "number" || typeof pvsyst !== "number") continue

    const existente = buscarEscenario(existentes, clave)
    if (!existente) {
      diff.crear.push({ nombre: NOMBRE_BACKEND[clave], variacionTarifaPct: tarifa, pvsystPct: pvsyst })
      const porDefecto = ESCENARIOS_DEFAULT[clave]
      if (valor.tarifaPct !== porDefecto.tarifaPct || valor.pvsystPct !== porDefecto.pvsystPct) {
        diff.editado = true
      }
      continue
    }

    const ini = inicial.escenarios[clave]
    const dto: ActualizarEscenarioDto = {}
    if (valor.tarifaPct !== ini.tarifaPct) dto.variacionTarifaPct = tarifa
    if (valor.pvsystPct !== ini.pvsystPct) dto.pvsystPct = pvsyst
    if (Object.keys(dto).length > 0) {
      diff.actualizar.push({ id: existente.id, dto })
      diff.editado = true
    }
  }
  return diff
}

export function roiAFormState(
  parque: Parque,
  generacion: GeneracionEstimadaMes[] = [],
  escenarios: EscenarioProyeccion[] = []
): RoiFormState {
  return {
    montoUsd: formatNumeroEsAr(parque.montoInvertidoUsd ?? null),
    plazoAnios: formatNumeroEsAr(parque.plazoProyectoAnios ?? null),
    omUsdPorKwp: formatNumeroEsAr(omTotalAUsdPorKwp(parque.costosOperativosAnualesUsd, parque.potenciaTotalKwp)),
    omIncrementoPct: formatNumeroEsAr(parque.incrementoAnualCostosPct ?? null),
    degradacionPct: formatNumeroEsAr(parque.degradacionAnualPct ?? null),
    generacion: generacionAFormState(generacion, inicioDe(parque)),
    escenarios: escenariosAFormState(escenarios),
  }
}

function validarNumero(
  texto: string,
  { min, max, entero = false, mensajeRango }: { min?: number; max?: number; entero?: boolean; mensajeRango: string }
): string | undefined {
  const n = parseNumeroEsAr(texto)
  if (n === null) return undefined
  if (n === "invalido") return "Ingresá un número válido."
  if (entero && !Number.isInteger(n)) return "Debe ser un número entero."
  if ((min !== undefined && n < min) || (max !== undefined && n > max)) return mensajeRango
  return undefined
}

export function validarRoiForm(state: RoiFormState, kwp: number): RoiErrores {
  const errores: RoiErrores = {}
  const poner = (clave: string, mensaje: string | undefined) => {
    if (mensaje) errores[clave] = mensaje
  }

  poner("monto", validarNumero(state.montoUsd, { min: 0, mensajeRango: "No puede ser negativo." }))
  poner("plazo", validarNumero(state.plazoAnios, { min: 1, max: 100, entero: true, mensajeRango: "Debe estar entre 1 y 100 años." }))
  poner("om", validarNumero(state.omUsdPorKwp, { min: 0, mensajeRango: "No puede ser negativo." }))
  if (!errores.om && parseNumeroEsAr(state.omUsdPorKwp) !== null && !(kwp > 0)) {
    errores.om = "Cargá la capacidad instalada primero."
  }
  poner("omIncremento", validarNumero(state.omIncrementoPct, { min: -100, max: 1000, mensajeRango: "Debe estar entre −100 % y 1000 %." }))
  poner("degradacion", validarNumero(state.degradacionPct, { min: 0, max: 100, mensajeRango: "Debe estar entre 0 % y 100 %." }))

  for (let mes = 1; mes <= 12; mes++) {
    poner(`gen-${mes}`, validarNumero(state.generacion[mes], { min: 0, mensajeRango: "No puede ser negativo." }))
  }

  for (const clave of NOMBRES_ESCENARIO) {
    const valor = state.escenarios[clave]
    const tarifa = parseNumeroEsAr(valor.tarifaPct)
    const pvsyst = parseNumeroEsAr(valor.pvsystPct)
    poner(
      `esc-${clave}-tarifa`,
      tarifa === null
        ? "Ingresá un valor."
        : validarNumero(valor.tarifaPct, { min: -100, max: 1000, mensajeRango: "Debe estar entre −100 % y 1000 %." })
    )
    poner(
      `esc-${clave}-pvsyst`,
      pvsyst === null
        ? "Ingresá un valor."
        : validarNumero(valor.pvsystPct, { min: 0, max: 200, mensajeRango: "Debe estar entre 0 % y 200 %." })
    )
  }

  return errores
}

type Campo = number | null | undefined

/** `undefined` = sin cambio; `null` = vaciado; número = nuevo valor. Texto inválido se ignora. */
function cambioNumerico(inicial: string, actual: string): Campo {
  if (inicial === actual) return undefined
  const n = parseNumeroEsAr(actual)
  if (n === "invalido") return undefined
  return n
}

/** Solo los campos financieros del parque que cambiaron. */
export function diffRoiParque(inicial: RoiFormState, actual: RoiFormState, kwp: number): UpdateParqueDto {
  const dto: UpdateParqueDto = {}

  const monto = cambioNumerico(inicial.montoUsd, actual.montoUsd)
  if (monto !== undefined) dto.montoInvertidoUsd = monto

  const plazo = cambioNumerico(inicial.plazoAnios, actual.plazoAnios)
  if (plazo !== undefined) dto.plazoProyectoAnios = plazo

  const om = cambioNumerico(inicial.omUsdPorKwp, actual.omUsdPorKwp)
  if (om === null) dto.costosOperativosAnualesUsd = null
  else if (om !== undefined) {
    const total = omUsdPorKwpATotal(om, kwp)
    if (total !== null) dto.costosOperativosAnualesUsd = total
  }

  const incremento = cambioNumerico(inicial.omIncrementoPct, actual.omIncrementoPct)
  if (incremento !== undefined) dto.incrementoAnualCostosPct = incremento

  const degradacion = cambioNumerico(inicial.degradacionPct, actual.degradacionPct)
  if (degradacion !== undefined) dto.degradacionAnualPct = degradacion

  return dto
}

function escenariosCambiaron(base: RoiFormState, actual: RoiFormState): boolean {
  return NOMBRES_ESCENARIO.some((clave) => {
    const a = base.escenarios[clave]
    const b = actual.escenarios[clave]
    return a.tarifaPct !== b.tarifaPct || a.pvsystPct !== b.pvsystPct
  })
}

/**
 * Payload de un guardado. `base` es lo último persistido en este panel (al abrir, el
 * formulario cargado). Así un reintento después de un guardado parcial incluye las
 * correcciones hechas sobre una sección que ya había salido bien, y no reenvía lo que
 * no cambió. Los escenarios por defecto se crean una sola vez, junto con otro cambio,
 * hasta que esa sección se guarda (`escenariosSincronizados`).
 */
export function buildGuardarRoiPayload(
  parque: Pick<Parque, "potenciaTotalKwp" | "inicioOperaciones" | "fechaPuestaEnMarcha">,
  existentes: EscenarioProyeccion[],
  base: RoiFormState,
  actual: RoiFormState,
  escenariosSincronizados: boolean
): GuardarRoiPayload {
  const payload: GuardarRoiPayload = {}

  const diffParque = diffRoiParque(base, actual, parque.potenciaTotalKwp)
  if (Object.keys(diffParque).length > 0) payload.parque = diffParque

  const inicio = parque.inicioOperaciones ?? parque.fechaPuestaEnMarcha.slice(0, 7)
  const diffGen = diffGeneracion(base, actual, inicio)
  if (diffGen.upsert.length > 0 || diffGen.borrar.length > 0) payload.generacion = diffGen

  const diffEsc = diffEscenarios(existentes, base, actual)
  const hayOtros = payload.parque !== undefined || payload.generacion !== undefined
  if (escenariosCambiaron(base, actual) || (!escenariosSincronizados && diffEsc.crear.length > 0 && hayOtros)) {
    payload.escenarios = { crear: diffEsc.crear, actualizar: diffEsc.actualizar }
  }

  return payload
}

/**
 * Avanza la base solo con las secciones que el backend confirmó. El formulario enviado
 * es el del clic, no el estado posterior: lo tipeado mientras se guardaba sigue siendo
 * un cambio pendiente.
 */
export function baselineTrasGuardado(
  base: RoiFormState,
  enviado: RoiFormState,
  secciones: GuardarRoiResult["secciones"]
): { base: RoiFormState; escenariosSincronizados: boolean } {
  const next: RoiFormState = {
    ...base,
    generacion: { ...base.generacion },
    escenarios: {
      optimista: { ...base.escenarios.optimista },
      base: { ...base.escenarios.base },
      conservador: { ...base.escenarios.conservador },
    },
  }

  if (secciones.parque === "ok") {
    next.montoUsd = enviado.montoUsd
    next.plazoAnios = enviado.plazoAnios
    next.omUsdPorKwp = enviado.omUsdPorKwp
    next.omIncrementoPct = enviado.omIncrementoPct
    next.degradacionPct = enviado.degradacionPct
  }
  if (secciones.generacion === "ok") next.generacion = { ...enviado.generacion }
  if (secciones.escenarios === "ok") {
    next.escenarios = {
      optimista: { ...enviado.escenarios.optimista },
      base: { ...enviado.escenarios.base },
      conservador: { ...enviado.escenarios.conservador },
    }
  }

  return { base: next, escenariosSincronizados: secciones.escenarios === "ok" }
}
