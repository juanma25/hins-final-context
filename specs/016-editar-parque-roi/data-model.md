# Data Model: Edición de datos del parque y de ROI

Tipos en `lib/api/types.ts` (fuente única, Principio I). Estados de formulario en `lib/parque-edicion.ts` y `lib/roi-edicion.ts`.

## Parque (ampliado)

`ParqueResponseDto` del backend. Se agregan al tipo `Parque` existente los campos que hoy faltan:

| Campo | Tipo | Notas |
|---|---|---|
| `inicioOperaciones` | `string` (`YYYY-MM`) | Requerido en response |
| `potenciaAcopleKw` | `number \| null` | Se muestra como kWp (supuesto de spec) |
| `equipamiento` | `string \| null` | ≤ 2000 |
| `numeroMedidor` | `string \| null` | Solo lectura (medidor principal) |
| `fotoUrl` | `string \| null` | Ruta `/parques/{id}/foto?v=…` o null |
| `montoInvertidoUsd` | `number \| null` | ≥ 0 |
| `plazoProyectoAnios` | `number \| null` | entero 1–100 |
| `costosOperativosAnualesUsd` | `number \| null` | total anual USD, ≥ 0 |
| `incrementoAnualCostosPct` | `number \| null` | −100..1000 |
| `degradacionAnualPct` | `number \| null` | 0..100 |

Existentes: `id`, `proyectoId`, `nombreExterno`, `potenciaTotalKwp`, `fechaPuestaEnMarcha`, …

## UpdateParqueDto

Todos opcionales; solo se envían los modificados. `nombreExterno`, `potenciaTotalKwp`, `inicioOperaciones` no admiten `null`; el resto admite `null` (borra).

## GeneracionEstimadaMes

| Campo | Tipo |
|---|---|
| `anio` | `number` (2000–2100) |
| `mes` | `number` (1–12) |
| `energiaKwh` | `number` (≥ 0) |
| `anteriorAInicioOperaciones` | `boolean` (solo response) |

`CargarGeneracionEstimadaDto = { registros: { anio, mes, energiaKwh }[] }` (1–120).

## EscenarioProyeccion

| Campo | Tipo | Validación |
|---|---|---|
| `id` | `string` | — |
| `parqueId` | `string` | — |
| `nombre` | `string` | 1–100, único por parque (case-insensitive) |
| `variacionTarifaPct` | `number` | −100..1000 |
| `pvsystPct` | `number` | 0..200 |

## Etiqueta de UI → campo del modelo

| Etiqueta en pantalla | Campo |
|---|---|
| Nombre del parque | `nombreExterno` |
| Inicio de operaciones (mes/año) | `inicioOperaciones` (`YYYY-MM`) |
| Capacidad instalada (kWp) | `potenciaTotalKwp` |
| Potencia de acople (kWp, sin conversión; unidad por confirmar con negocio) | `potenciaAcopleKw` |
| Equipamiento | `equipamiento` |
| N° de Medidor | `numeroMedidor` (solo lectura) |
| Monto Total Invertido (u$s) | `montoInvertidoUsd` |
| Plazo del proyecto (años) | `plazoProyectoAnios` |
| Costo anual O&M (u$s/kWp) | `costosOperativosAnualesUsd` ÷ `potenciaTotalKwp` |
| Incremento anual O&M (%) | `incrementoAnualCostosPct` |
| Degradación anual (%) | `degradacionAnualPct` |
| Tarifa USD/año (%) | `variacionTarifaPct` |
| Prod. PVsyst (%) | `pvsystPct` |

## Estados de formulario (cliente)

### ParqueFormState (`lib/parque-edicion.ts`)

Valores como string tal cual se tipean:
`nombre`, `mesInicio` (1–12), `anioInicio`, `capacidadKwp`, `acopleKwp`, `equipamiento`, más `fotoNueva: File | null`.

Funciones puras (con tests):
- `parqueAFormState(parque)` → estado inicial.
- `validarParqueForm(state)` → `Record<campo, mensaje>` (nombre 1–200; capacidad > 0; acople ≥ 0 o vacío; equipamiento ≤ 2000; mes/año válidos).
- `diffParqueForm(inicial, actual)` → `UpdateParqueDto` solo con cambios; vacío opcional → `null`.
- `aInicioOperaciones(mes, anio)` / `desdeInicioOperaciones("YYYY-MM")`.

### RoiFormState (`lib/roi-edicion.ts`)

`montoUsd`, `plazoAnios`, `omUsdPorKwp`, `omIncrementoPct`, `degradacionPct`, `generacion: Record<1..12, string>`, `escenarios: { optimista|base|conservador: { tarifaPct, pvsystPct } }`.

Funciones puras (con tests):
- `omTotalAUsdPorKwp(total, kwp)` / `omUsdPorKwpATotal(usdKwp, kwp)` — redondeo 2 decimales; `kwp ≤ 0` → null.
- `periodosAnio1(inicioOperaciones)` → `Map<mesCalendario, {anio, mes}>` (12 entradas).
- `generacionAFormState(registros, inicio)` / `diffGeneracion(inicial, actual, inicio)` → `{ upsert: Registro[], borrar: {anio, mes}[] }`.
- `totalAnual(generacion)`.
- `escenariosAFormState(escenarios)` (defaults si faltan) / `diffEscenarios(existentes, actual)` → `{ crear: CrearEscenarioDto[], actualizar: {id, dto}[] }`.
- `resumenEscenarios(state)` → `"Opt 2% / 100% · Base 0% / 90% · Cons -2% / 80%"`.
- `estaEnOperacion(inicioOperaciones, hoyArgentina)` → `inicio ≤ mes actual`.
- `validarRoiForm(state, kwp)` → errores por campo / celda.
- `diffRoiParque(parque, state)` → `UpdateParqueDto` (financieros).

### Otros módulos puros

- `lib/numero-es-ar.ts`: `parseNumeroEsAr`, `formatNumeroEsAr`.
- `lib/foto-parque.ts`: `validarArchivoFoto(file: {type, size})` → `null | mensaje` (JPG/PNG/WebP, ≤ 5 MB = 5 × 1024 × 1024).
- `lib/parque-permisos.ts`: `puedeEditarParque(role)` → `HINS_ADMIN | AGC`.

## Resultado de guardado ROI

```text
GuardarRoiResult = {
  ok: boolean
  secciones: { parque?: "ok" | string; generacion?: "ok" | string; escenarios?: "ok" | string }
}
```
Una sección ausente = no había cambios. Una sección con mensaje = falló (FR-021). Orden: parque → generación → escenarios; si falla una, las siguientes igual se intentan (son independientes).
