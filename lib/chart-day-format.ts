// lib/chart-day-format.ts

export function formatChartDayShort(d: Date): string {
  const day = d.getDate()
  const month = d.toLocaleString("es-AR", { month: "short" })
  return `${day} ${month}`
}

export function formatChartDayLong(d: Date): string {
  return d.toLocaleDateString("es-AR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })
}

/** Date picker — ej. "Mayo 20, 2026" */
export function formatChartDayPicker(d: Date): string {
  const month = d.toLocaleString("es-AR", { month: "long" })
  const monthLabel = month.charAt(0).toUpperCase() + month.slice(1)
  return `${monthLabel} ${d.getDate()}, ${d.getFullYear()}`
}

/** Nav prev/next y label derecho — ej. "May 19" */
export function formatChartDayNavShort(d: Date): string {
  const month = d.toLocaleString("en-US", { month: "short" })
  return `${month} ${d.getDate()}`
}

export function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

export function addCalendarDays(d: Date, delta: number): Date {
  const next = new Date(d)
  next.setDate(next.getDate() + delta)
  return next
}

/** Horas abreviadas inline — ej. "12:00" → "12 Hrs" */
export function formatChartHourCompact(hour: string): string {
  const [h] = hour.split(":")
  const parsed = Number.parseInt(h ?? "", 10)
  if (!Number.isFinite(parsed)) {
    return hour
  }
  return `${parsed} Hrs`
}

/** Horas en tooltip — ej. "12:00" → "12:00 Hrs" */
export function formatChartHourTooltip(hour: string): string {
  if (!hour) {
    return hour
  }
  return `${hour} Hrs`
}

/** Pico diario — ej. "2,8 kW · 12 Hrs" */
export function formatDailyPeakLabel(value: string, hour: string): string {
  return `${value} · ${formatChartHourCompact(hour)}`
}

/** Selector de mes de 1M — ej. "Diciembre 2026" (specs/017). */
export function formatChartMonthPicker(d: Date): string {
  const month = d.toLocaleString("es-AR", { month: "long" })
  return `${month.charAt(0).toUpperCase()}${month.slice(1)} ${d.getFullYear()}`
}

/** Período "YYYY-MM" de una fecha (calendario local, igual criterio que `toDateKey`). */
export function toPeriodoKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
}

/** Primer día del mes desplazado `delta` meses — evita desbordes de día (31 mar − 1 mes). */
export function addCalendarMonths(d: Date, delta: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + delta, 1)
}

export function isSameCalendarMonth(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()
}
