# Quickstart / validación

Prerrequisitos: `npm install`, `.env` con API HINS, usuario con acceso a un parque con medidor principal y FusionSolar.

1. Tests: `npm test -- energia-comparativa argentina-day-range` — deben cubrir: delta horario DIMMs, delta FusionSolar (incluye acumulado decreciente, hueco horario, primera hora), agregación diaria, mes de 28/31 días, mes en curso.
2. `npm run lint && npx tsc --noEmit`.
3. `npm run dev` → detalle de parque GDD (`/gdd/performance?proyectoId=…`).
   - DIA con un día soleado: la curva sube, tiene pico central y baja (campana); la suma de horas ≈ total del día.
   - 1M: barras agrupadas por día, dos series; días sin dato sin barra; suma ≈ total mensual ("Generada en [mes]").
   - 6M/1A/TODO sin cambios; navegación por fecha en DIA sin errores.
4. Verificar con datos reales que la consulta del mes del medidor principal no se trunca (volumen ≈3000 filas); si se trunca, dividir la ventana (ver research D4).
