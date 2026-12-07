# Contrato: Límites internos del front (Route Handlers y Server Actions)

## Route Handlers

### `GET /api/parques/[parqueId]/edicion-roi`
Rol `HINS_ADMIN | AGC` (si no → 403). Respuesta 200:
```json
{ "parque": Parque, "generacion": GeneracionEstimadaMes[], "escenarios": EscenarioProyeccion[] }
```
401 / 403 / 404 / 500 → `{ "message": string }`.

### `GET /api/parques/[parqueId]/foto`
Proxy del binario. 200 con `Content-Type` original y `Cache-Control: private, max-age=3600`; 404 sin foto.
Query `v` ignorada (solo rompe caché).

### `PUT /api/parques/[parqueId]/foto`
Body `multipart/form-data`, campo `foto`. Revalida tipo (JPG/PNG/WebP) y tamaño (≤ 5 MB) también en servidor antes de reenviar.
200 → `Parque`; 400 / 403 / 404 / 413 → `{ "message": string }`.

## Server Actions (`app/actions/parque-edicion.ts`, `"use server"`)

```ts
actualizarParqueAction(parqueId: string, dto: UpdateParqueDto): Promise<ActionResult<Parque>>

guardarRoiAction(parqueId: string, payload: {
  parque?: UpdateParqueDto            // financieros cambiados
  generacion?: { upsert: RegistroGeneracion[]; borrar: { anio: number; mes: number }[] }
  escenarios?: { crear: CrearEscenarioDto[]; actualizar: { id: string; dto: ActualizarEscenarioDto }[] }
}): Promise<GuardarRoiResult>
```
Ambas: 401 → `redirect("/login")`; revalidan `/gdd/performance`, `/gdd/roi`, `/gdcv/performance`, `/gdcv/roi`.

## Componentes (props públicas)

```ts
// components/parque-edicion/ParqueAccionesMenu.tsx  ("use client")
{ parque: Parque; modelo: "GDD" | "GDCV" }   // se renderiza solo si puedeEditar

// components/parque-edicion/EditarParqueSheet.tsx
{ parque: Parque; modelo: "GDD" | "GDCV"; open: boolean; onOpenChange(open: boolean): void }

// components/parque-edicion/EditarRoiSheet.tsx
{ parqueId: string; modelo: "GDD" | "GDCV"; open: boolean; onOpenChange(open: boolean): void }

// GddPageHeading / GdcvPageHeading: nueva prop opcional
{ edicion?: { parque: Parque; puedeEditar: boolean } }
```
