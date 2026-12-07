# Data Model

Sin persistencia nueva. Tipos de vista (en `lib/energia-comparativa.ts`):

- **ComparativaGeneracionDiariaPunto** (existente, cambia el significado): `{ label: "HH:00", dimmsKwh: number|null, huaweiKwh: number|null }`. Ahora los valores son energía **de la hora** (nominal), ≥ 0. `null` = la fuente no tiene datos ese día.
- **ComparativaGeneracionDiaMesPunto** (nuevo): `{ label: "DD", fecha: "YYYY-MM-DD", dimmsKwh: number|null, huaweiKwh: number|null }`. `null` = sin dato ese día en esa fuente; `0` = generación cero real.

Reglas:
- Delta horario FusionSolar = `max(0, acum(h) − acum(h_prev))`, `h_prev` = hora anterior con dato; primera hora = su acumulado.
- DIMMs hora = Σ `energiaActivaExportadaWh` de esa hora / 1000.
- DIMMs día = Σ de sus registros en día Argentina / 1000; día sin ningún registro → `null`.
- Días del mes: de 1 hasta el último día del mes (o hasta hoy si es el mes en curso). Un día sin dato en ambas fuentes queda sin barras.
- Valores nunca negativos.

Fuentes: `RegistroEnergiaDia`, `RegistroMedidorPrincipal`, `RegistroEnergiaDiario` (existentes, sin cambios).
