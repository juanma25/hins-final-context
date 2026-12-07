import type { Parque, UpdateParqueDto } from "@/lib/api/types"
import { formatNumeroEsAr, parseNumeroEsAr } from "@/lib/numero-es-ar"

/** Valores tal como se tipean/seleccionan en el panel "Editar datos del parque". */
export interface ParqueFormState {
  nombre: string
  /** Mes de inicio, "1".."12". */
  mesInicio: string
  /** Año de inicio, ej. "2024". */
  anioInicio: string
  capacidadKwp: string
  acopleKwp: string
  equipamiento: string
}

export type ParqueFormErrores = Partial<
  Record<"nombre" | "inicio" | "capacidadKwp" | "acopleKwp" | "equipamiento", string>
>

export const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
] as const

const NOMBRE_MAX = 200
const EQUIPAMIENTO_MAX = 2000

export function aInicioOperaciones(mes: number, anio: number): string {
  return `${anio}-${String(mes).padStart(2, "0")}`
}

export function desdeInicioOperaciones(inicio: string): { mes: number; anio: number } {
  const [anio, mes] = inicio.split("-").map(Number)
  return { mes, anio }
}

/** Años seleccionables para el inicio de operaciones (FR-007): 2000 … año actual + 5. */
export function aniosDisponibles(anioActual: number): number[] {
  const hasta = anioActual + 5
  return Array.from({ length: hasta - 2000 + 1 }, (_, i) => 2000 + i)
}

export function parqueAFormState(parque: Parque): ParqueFormState {
  const inicio = parque.inicioOperaciones ?? parque.fechaPuestaEnMarcha.slice(0, 7)
  const { mes, anio } = desdeInicioOperaciones(inicio)
  return {
    nombre: parque.nombreExterno ?? "",
    mesInicio: String(mes),
    anioInicio: String(anio),
    capacidadKwp: formatNumeroEsAr(parque.potenciaTotalKwp),
    acopleKwp: formatNumeroEsAr(parque.potenciaAcopleKw ?? null),
    equipamiento: parque.equipamiento ?? "",
  }
}

export function validarParqueForm(state: ParqueFormState): ParqueFormErrores {
  const errores: ParqueFormErrores = {}

  const nombre = state.nombre.trim()
  if (nombre === "") errores.nombre = "Ingresá el nombre del parque."
  else if (nombre.length > NOMBRE_MAX) errores.nombre = `Máximo ${NOMBRE_MAX} caracteres.`

  const mes = Number(state.mesInicio)
  const anio = Number(state.anioInicio)
  if (!Number.isInteger(mes) || mes < 1 || mes > 12 || !Number.isInteger(anio) || anio < 2000) {
    errores.inicio = "Elegí el mes y el año de inicio."
  }

  const capacidad = parseNumeroEsAr(state.capacidadKwp)
  if (capacidad === null) errores.capacidadKwp = "Ingresá la capacidad instalada."
  else if (capacidad === "invalido") errores.capacidadKwp = "Ingresá un número válido."
  else if (capacidad <= 0) errores.capacidadKwp = "Debe ser mayor que 0."

  const acople = parseNumeroEsAr(state.acopleKwp)
  if (acople === "invalido") errores.acopleKwp = "Ingresá un número válido."
  else if (acople !== null && acople < 0) errores.acopleKwp = "No puede ser negativa."

  if (state.equipamiento.length > EQUIPAMIENTO_MAX) {
    errores.equipamiento = `Máximo ${EQUIPAMIENTO_MAX} caracteres.`
  }

  return errores
}

/** Solo los campos modificados (FR-008). Vaciar un opcional que tenía valor → `null`. */
export function diffParqueForm(inicial: ParqueFormState, actual: ParqueFormState): UpdateParqueDto {
  const dto: UpdateParqueDto = {}

  const nombre = actual.nombre.trim()
  if (nombre !== inicial.nombre.trim()) dto.nombreExterno = nombre

  if (actual.mesInicio !== inicial.mesInicio || actual.anioInicio !== inicial.anioInicio) {
    dto.inicioOperaciones = aInicioOperaciones(Number(actual.mesInicio), Number(actual.anioInicio))
  }

  const capInicial = parseNumeroEsAr(inicial.capacidadKwp)
  const capActual = parseNumeroEsAr(actual.capacidadKwp)
  if (typeof capActual === "number" && capActual !== capInicial) dto.potenciaTotalKwp = capActual

  const acopleInicial = parseNumeroEsAr(inicial.acopleKwp)
  const acopleActual = parseNumeroEsAr(actual.acopleKwp)
  if (acopleActual !== "invalido" && acopleActual !== acopleInicial) dto.potenciaAcopleKw = acopleActual

  const equipInicial = inicial.equipamiento.trim()
  const equipActual = actual.equipamiento.trim()
  if (equipActual !== equipInicial) dto.equipamiento = equipActual === "" ? null : equipActual

  return dto
}
