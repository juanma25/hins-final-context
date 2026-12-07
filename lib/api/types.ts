// Tipos 1:1 con contracts/openapi.json — ver specs/001-api-integration-remove-mocks/data-model.md

export type UsuarioRole = "HINS_ADMIN" | "GDD_OWNER" | "AGC" | "SOCIO"
export type ModeloNegocio = "GDD" | "GDC" | "GDCV"
export type TipoCargo = "CON_POTENCIA" | "SIN_POTENCIA"
export type ModeloSincronizado = "ESTACIONES" | "DISPOSITIVOS" | "ENERGIA" | "ALARMAS"
export type EstadoAlarma = "ACTIVA" | "LIMPIA"
export type EstadoEjecucionSincronizacion = "EN_CURSO" | "EXITOSO" | "FALLIDO"

export interface ErrorResponse {
  statusCode: number
  message: string
}

export interface RegisterDto {
  email: string
  nombre: string
  password: string
}

export interface LoginDto {
  email: string
  password: string
}

export interface LoginResponse {
  access_token: string
}

export interface Usuario {
  id: string
  email: string
  nombre: string
  role: UsuarioRole
  activo: boolean
}

export interface UsuarioMe {
  id: string
  email: string
  nombre: string
  role: UsuarioRole
}

export interface UpdateUsuarioDto {
  nombre?: string
  role?: UsuarioRole
  activo?: boolean
}

export interface CreateProyectoDto {
  nombre: string
  modelo: ModeloNegocio
  ubicacion: string
}

export interface Proyecto {
  id: string
  nombre: string
  modelo: ModeloNegocio
  ubicacion: string
  fechaAlta: string
  activo: boolean
  imageUrl?: string
  /** Parques del proyecto con su foto (el listado ya los trae; evita una consulta por proyecto). */
  parques?: ParqueResumen[]
}

export interface ParqueResumen {
  id: string
  nombreExterno: string | null
  /** Ruta de la foto (`/parques/{id}/foto?v=…`) o null si no tiene. */
  fotoUrl: string | null
}

export interface CreateParqueDto {
  proyectoId: string
  potenciaTotalKwp: number
  fechaPuestaEnMarcha: string
}

/**
 * Los campos agregados por la spec 016 son opcionales en el tipo para tolerar
 * respuestas/fixtures anteriores; el backend siempre los devuelve (nulos si no hay dato).
 */
export interface Parque {
  id: string
  proyectoId: string
  potenciaTotalKwp: number
  fechaPuestaEnMarcha: string
  /** Mes y año de inicio de operaciones (`YYYY-MM`, hora Argentina). */
  inicioOperaciones?: string
  stationExternalId: string | null
  nombreExterno: string | null
  /** Potencia de acople: el backend la declara en kW (la UI la rotula kWp, ver spec 016). */
  potenciaAcopleKw?: number | null
  equipamiento?: string | null
  /** Número de serie del medidor principal; solo lectura. */
  numeroMedidor?: string | null
  /** Ruta de la foto (`/parques/{id}/foto?v=…`) o null. */
  fotoUrl?: string | null
  montoInvertidoUsd?: number | null
  plazoProyectoAnios?: number | null
  /** Total anual en USD (no por kWp). */
  costosOperativosAnualesUsd?: number | null
  incrementoAnualCostosPct?: number | null
  degradacionAnualPct?: number | null
  direccion: string | null
  longitud: number | null
  latitud: number | null
  contactoNombre: string | null
  contactoInfo: string | null
}

/** Campos opcionales: `null` borra el valor, omitirlo lo deja igual. */
export interface UpdateParqueDto {
  nombreExterno?: string
  potenciaTotalKwp?: number
  inicioOperaciones?: string
  potenciaAcopleKw?: number | null
  equipamiento?: string | null
  fotoUrl?: string | null
  montoInvertidoUsd?: number | null
  plazoProyectoAnios?: number | null
  costosOperativosAnualesUsd?: number | null
  incrementoAnualCostosPct?: number | null
  degradacionAnualPct?: number | null
}

export interface RegistroGeneracion {
  anio: number
  mes: number
  energiaKwh: number
}

export interface GeneracionEstimadaMes extends RegistroGeneracion {
  anteriorAInicioOperaciones: boolean
}

export interface CargarGeneracionEstimadaDto {
  registros: RegistroGeneracion[]
}

export interface EscenarioProyeccion {
  id: string
  parqueId: string
  nombre: string
  variacionTarifaPct: number
  pvsystPct: number
}

export interface CrearEscenarioDto {
  nombre: string
  variacionTarifaPct: number
  pvsystPct: number
}

export type ActualizarEscenarioDto = Partial<CrearEscenarioDto>

/** Resultado por sección del guardado de ROI: ausente = sin cambios; "ok" o mensaje de error. */
export interface GuardarRoiResult {
  ok: boolean
  secciones: {
    parque?: string
    generacion?: string
    escenarios?: string
  }
}

export interface CreateSocioDto {
  parqueId: string
  nombre: string
  participacionPorcentaje: number
  tipoCargo: TipoCargo
  medidorNumero: string
  suministroNumero: string
  contratoNumero: string
}

export interface Socio {
  id: string
  parqueId: string
  nombre: string
  participacionPorcentaje: number
  tipoCargo: TipoCargo
  medidorNumero: string
  suministroNumero: string
  contratoNumero: string
  usuarioId: string | null
  /** Todos los medidores del socio (puede tener varios). */
  medidores?: MedidorDeSocio[]
  /** participacionPorcentaje / 100 × potencia total del parque (kWp). */
  potenciaAsociadaKwp?: number
}

export interface MedidorDeSocio {
  id: string
  numeroSerie: string
  suministroNumero?: string
  contratoNumero?: string
}

export interface Dispositivo {
  id: string
  parqueId: string
  externalDeviceId: string
  serialNumber: string | null
  nombre: string | null
  tipoId: number
  modelo: string | null
  softwareVersion: string | null
  datosMonitoreo: Record<string, unknown> | null
  ultimaSincronizacion: string | null
}

export interface Alarma {
  id: string
  parqueId: string
  dispositivoId: string | null
  externalAlarmId: number
  esnCodeExterno: string | null
  nombre: string
  causa: string | null
  causaId: number | null
  tipo: number
  severidad: number
  fechaGenerada: string
  estado: EstadoAlarma
  fechaLimpiada: string | null
  ultimaSincronizacion: string
}

export interface RegistrarEnergiaDto {
  periodo: string
  energiaInyectadaKwh?: number
  energiaGeneradaKwh?: number
  creditoGenerado?: number
  ahorroEpec?: number
}

export interface RegistroEnergia {
  id: string
  parqueId: string
  periodo: string
  energiaInyectadaKwh: number | null
  energiaGeneradaKwh: number | null
  creditoGenerado: number | null
  ahorroEpec: number | null
}

/**
 * Forma real de lectura de GET /parques/{parqueId}/energia — distinta de
 * RegistroEnergia (que refleja el DTO de escritura/swagger). Ver
 * specs/002-park-energy-chart/research.md Decision 1/2.
 */
export interface RegistroEnergiaMensual {
  periodo: string
  energiaMesKwh: number | null
  ingresoMes: number | null
}

/**
 * Forma real de lectura de GET /parques/{parqueId}/energia?periodo=YYYY-MM —
 * granularidad diaria dentro de un mes. Ver
 * specs/003-monthly-generation-kpi/research.md Decision 1.
 */
export interface RegistroEnergiaDiario {
  fecha: string
  energiaDiaKwh: number | null
  ingresoDia: number | null
}

/**
 * Forma real de lectura de GET /parques/{parqueId}/energia?periodo=YYYY-MM-DD —
 * snapshot de energía de un día puntual. Distinta de RegistroEnergiaDiario
 * (forma de ?periodo=YYYY-MM, un array de días dentro de un mes). Ver
 * specs/004-daily-monthly-energy-view/research.md Decision 1.
 */
export interface RegistroEnergiaDia {
  capturadoEn: string
  energiaDiaKwh: number | null
  ingresoDia: number | null
  energiaTotalKwh: number | null
  energiaInyectadaDiaKwh: number | null
  energiaConsumidaDiaKwh: number | null
}

/**
 * Forma real (slim) de un registro crudo de
 * GET /parques/{parqueId}/medidor-principal/registros?desde=...&hasta=... —
 * solo los campos usados por la comparativa diaria (DIMMs vs Huawei). Cada
 * registro ya es el delta de energía de su intervalo (confirmado por el
 * usuario), no una lectura acumulada del medidor.
 */
export interface RegistroMedidorPrincipal {
  /** Momento de la medición, hora local del parque (America/Argentina/Buenos_Aires). */
  fechaHora: string
  /** Delta de energía activa exportada del intervalo, en Wh. */
  energiaActivaExportadaWh: number | null
}

/**
 * Forma real de lectura de
 * GET /parques/{parqueId}/medidor-principal/registros/consolidado?periodo=YYYY-MM —
 * solo los campos usados por la comparativa DIMMs vs Huawei (no se persiste
 * `porTarifa`). Ver specs/012-comparativa-dimms-huawei/contracts/medidor-principal-consolidado.md.
 */
export interface ConsolidadoMedidorPrincipal {
  desde: string
  hasta: string
  totalRegistros: number
  energiaActivaExportadaKwh: number | null
}

export interface RegistrarRoiDto {
  socioId?: string
  periodo: string
  inversionMeta: number
  creditoAcumulado: number
  paybackEstimadoMeses?: number
  tir?: number
}

export interface RegistroRoi {
  id: string
  parqueId: string
  socioId: string | null
  periodo: string
  inversionMeta: number
  creditoAcumulado: number
  paybackEstimadoMeses: number | null
  tir: number | null
}

export interface RegistrarMantenimientoDto {
  periodo: string
  cantidadMantenciones: number
  costosAsociados: number
  detalle?: string
}

export interface RegistroMantenimiento {
  id: string
  parqueId: string
  periodo: string
  cantidadMantenciones: number
  costosAsociados: number
  detalle: string | null
}

export interface UltimaEjecucionDto {
  inicio: string
  fin: string | null
  estado: EstadoEjecucionSincronizacion
  registrosProcesados: number
  registrosOmitidos: number
}

export interface ConfiguracionSincronizacionDto {
  modelo: ModeloSincronizado
  intervaloMs: number
  habilitado: boolean
  ultimaEjecucion: UltimaEjecucionDto
}

export interface ActualizarConfiguracionSincronizacionDto {
  intervaloMs?: number
  habilitado?: boolean
}

export interface RegistroEjecucionSincronizacionDto {
  inicio: string
  fin: string | null
  estado: EstadoEjecucionSincronizacion
  registrosProcesados: number
  registrosOmitidos: number
  mensajeError: string | null
}

/**
 * Cada item es un registro plano devuelto tal cual por la API externa
 * consultada por el backend — sin esquema fijo más allá de `id`/`socioId`/
 * `obtenidoEn` (ver specs/010-socio-historico-tablas/research.md, corregido
 * respecto a la asunción inicial de un wrapper `payload`).
 */
export type RegistroHistorico = Record<string, unknown>
export type FacturacionHistorico = Record<string, unknown>
export type MedicionHistorico = Record<string, unknown>

// ─── Configuración de administrador (specs/013-admin-config-tarifas-costos) ─────

export type TarifaEstado = "HISTORICA" | "VIGENTE" | "FUTURA"
export type TipoCosto = "FIJO" | "VARIABLE"
export type Periodicidad = "DIARIA" | "MENSUAL" | "ANUAL"
export type TipoCambioTipo = "PROYECTO" | "REAL"

export interface Tarifa {
  id: string
  nombre: string
  valorEnergia: number
  valorInyeccion: number
  unidad: string
  vigenteDesde: string
  vigenteHasta: string | null
  estado: TarifaEstado
}

export interface CreateTarifaDto {
  nombre: string
  valorEnergia: number
  valorInyeccion: number
  unidad: string
  vigenteDesde: string
}

export type UpdateTarifaDto = Partial<Omit<CreateTarifaDto, "nombre">>

export interface Costo {
  id: string
  proyectoId: string
  parqueId: string
  concepto: string
  tipoCosto: TipoCosto
  valor: number
  moneda: string
  unidad: string
}

export interface CreateCostoDto {
  proyectoId: string
  parqueId: string
  concepto: string
  tipoCosto: TipoCosto
  valor: number
  moneda: string
  unidad: string
}

export type UpdateCostoDto = Partial<CreateCostoDto>

export interface TipoCambio {
  id: string
  tipo: TipoCambioTipo
  periodicidad: Periodicidad
  periodo: string
  valor: number
  unidad: "ARS/USD"
}

export interface CreateTipoCambioDto {
  periodo: string
  periodicidad: Periodicidad
  tipo: TipoCambioTipo
  valor: number
  unidad: "ARS/USD"
}

export type UpdateTipoCambioDto = Partial<CreateTipoCambioDto>

// ─── Esquemas tarifarios (specs/014-esquemas-tarifarios) ─────────────────────

export type TipoFranja = "RESTO" | "PICO" | "VALLE"
export type EsquemaEstado = "HISTORICA" | "VIGENTE" | "FUTURA"
export type DestinoTipo = "PARQUE" | "SOCIO"
export type OrigenValor = "PROPIO" | "CATALOGO"

/** Destino de un esquema: un parque, o un socio de ese parque. */
export type Destino = { tipo: "PARQUE"; parqueId: string } | { tipo: "SOCIO"; parqueId: string; socioId: string }

export interface DestinoRef {
  tipo: DestinoTipo
  id: string
}

export interface Franja {
  tipo: TipoFranja
  horaInicio: string
  horaFin: string
  tarifaNombre: string
  /** null = se toma del catálogo. */
  valorEnergia: number | null
  valorInyeccion: number | null
  unidad: string | null
}

export interface FranjaDto {
  tipo: TipoFranja
  tarifaNombre: string
  horaInicio?: string
  horaFin?: string
  valorEnergia?: number
  valorInyeccion?: number
  unidad?: string
}

export interface Esquema {
  id: string
  destino: DestinoRef
  vigenteDesde: string
  vigenteHasta: string | null
  estado: EsquemaEstado
  franjas: Franja[]
}

export interface CreateEsquemaDto {
  vigenteDesde: string
  franjas: FranjaDto[]
}

export interface UpdateEsquemaDto {
  vigenteDesde?: string
  franjas?: FranjaDto[]
}

export interface ValorConOrigen<T> {
  valor: T
  origen: OrigenValor
}

export interface FranjaEfectiva {
  tipo: TipoFranja
  horaInicio: string
  horaFin: string
  tarifaNombre: string
  versionCatalogoDesde: string | null
  valorEnergia: ValorConOrigen<number>
  valorInyeccion: ValorConOrigen<number>
  unidad: ValorConOrigen<string>
}

export interface EsquemaAplicado {
  id: string
  destino: DestinoRef
  vigenteDesde: string
  vigenteHasta: string | null
}

export interface FranjasEfectivas {
  esquema: EsquemaAplicado
  fecha: string
  franjas: FranjaEfectiva[]
}

// ---------------------------------------------------------------------------
// Ingresos por inyección — specs/015-ingresos-detalle-proyecto/data-model.md
// Los montos ARS/USD llegan como string decimal (2 decimales) y se conservan así.
// ---------------------------------------------------------------------------

/** PARQUE = medidor principal; SOCIOS = medidores de socio. Nunca se suman entre sí. */
export type AlcanceIngresos = "PARQUE" | "SOCIOS"
export type FranjaIngreso = "RESTO" | "PICO" | "VALLE"
export type AgruparIngresos = "intervalo" | "hora" | "dia" | "mes" | "total"

export interface CoberturaIngresos {
  registrosConEnergia: number
  /** > 0 ⇒ el total puede estar incompleto. */
  registrosSinIngreso: number
  ultimoIngresoCalculadoEn: string | null
}

export interface FranjaResumenIngreso {
  franja: FranjaIngreso
  energiaKwh: number
  montoArs: string
}

export interface FilaResumenIngreso {
  periodo: string
  montoArs: string
  energiaKwh: number
  registros: number
  valorInyeccionPromedio: number | null
  porFranja?: FranjaResumenIngreso[]
}

export interface TotalIngresos {
  montoArs: string
  energiaKwh: number
  registros: number
}

export interface ResumenIngresos {
  agrupar: AgruparIngresos
  alcance: AlcanceIngresos
  moneda: string
  items: FilaResumenIngreso[]
  total: TotalIngresos
  cobertura: CoberturaIngresos
}

export interface TarifaInyeccionVigente {
  valor: number
  unidad: string
  franja: FranjaIngreso
  vigenteDesde: string
  origen: "PROPIO" | "CATALOGO"
  variacionPct: number | null
}

export interface KpisIngresos {
  periodo: string
  alcance: AlcanceIngresos
  mes: TotalIngresos
  mesAnterior: { periodo: string; montoArs: string; energiaKwh: number }
  variacion: { montoPct: number | null; energiaPct: number | null }
  acumulado: { desde: string | null; montoArs: string; energiaKwh: number }
  tarifaInyeccionVigente: TarifaInyeccionVigente | null
  promedioPorSocio: { montoArs: string; sociosConIngreso: number } | null
  cobertura: CoberturaIngresos
}

export interface MedidorIngreso {
  medidorId: string
  numeroSerie: string
  energiaKwh: number
  montoArs: string
}

export interface IngresoPorSocio {
  socioId: string
  nombre: string
  participacionPorcentaje: number
  potenciaAsociadaKwp: number
  medidores: MedidorIngreso[]
  energiaKwh: number
  montoArs: string
  esquema: "PROPIO" | "PARQUE"
  sinMedidor: boolean
  sinIngresos: boolean
}

export interface IngresosPorSocio {
  desde: string
  hasta: string
  items: IngresoPorSocio[]
  total: { energiaKwh: number; montoArs: string; participacionPorcentaje: number }
}

export interface MesRoiRealizado {
  periodo: string
  ingresoArs: string
  tipoCambio: { valor: number; tipo: "PROYECTO" | "REAL"; periodicidad: "DIARIA" | "MENSUAL" | "ANUAL" } | null
  ingresoUsd: string | null
  acumuladoUsd: string
  porcentajeRecuperado: number | null
  tipoCambioFaltante: boolean
}

/** Por qué una TIR no se pudo calcular (GET /roi/realizado → `financiero`). */
export type MotivoTir =
  | "SIN_INVERSION"
  | "SIN_PLAZO"
  | "SIN_INGRESOS"
  | "SIN_GENERACION_ESTIMADA"
  | "SIN_TARIFA_BASE"
  | "SIN_RAIZ"
  | "SOLO_PARQUE"

export interface TirRoi {
  /** TIR anual en %; null si no se pudo calcular. */
  valorPct: number | null
  /** Motivo cuando `valorPct` es null; null si hay valor. */
  motivo: MotivoTir | null
}

export interface TirProyectadaRoi extends TirRoi {
  /** Escenario aplicado (query `escenarioId`), si hubo. */
  escenario: { id: string; nombre: string } | null
}

/** Inversión, plazo y TIR anuales del parque — solo para el parque, no por socio. */
export interface FinancieroRoi {
  inversionInicialUsd: string | null
  plazoAnios: number | null
  /** Flujos mensuales reales en USD desde la puesta en marcha, anualizada. */
  tirRealizada: TirRoi
  /** Generación estimada con degradación × tarifa promedio realizada − costos operativos, durante el plazo. */
  tirProyectada: TirProyectadaRoi
}

export interface RoiRealizado {
  parqueId: string
  socioId: string | null
  fechaPuestaEnMarcha: string
  inversionMeta: { valor: number; moneda: string; periodoRegistro: string } | null
  sinInversionMeta: boolean
  financiero: FinancieroRoi
  meses: MesRoiRealizado[]
  resumen: {
    acumuladoUsd: string
    pendienteUsd: string | null
    porcentajeRecuperado: number | null
    mesesTranscurridos: number
    aniosTranscurridos: number
    mesesSinTipoCambio: string[]
  }
}

/** Cambios a guardar desde "Editar datos de ROI"; cada sección es opcional (ausente = sin cambios). */
export interface GuardarRoiPayload {
  parque?: UpdateParqueDto
  generacion?: { upsert: RegistroGeneracion[]; borrar: { anio: number; mes: number }[] }
  escenarios?: {
    crear: CrearEscenarioDto[]
    actualizar: { id: string; dto: ActualizarEscenarioDto }[]
  }
}
