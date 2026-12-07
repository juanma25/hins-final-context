import { describe, it, expect } from "vitest"
import {
  addCalendarMonths,
  formatChartMonthPicker,
  isSameCalendarMonth,
  toPeriodoKey,
} from "@/lib/chart-day-format"

describe("chart month helpers", () => {
  it("toPeriodoKey → YYYY-MM with zero padding", () => {
    expect(toPeriodoKey(new Date(2026, 0, 31))).toBe("2026-01")
    expect(toPeriodoKey(new Date(2026, 11, 7))).toBe("2026-12")
  })

  it("formatChartMonthPicker → capitalized month and year", () => {
    expect(formatChartMonthPicker(new Date(2026, 11, 7))).toBe("Diciembre 2026")
    expect(formatChartMonthPicker(new Date(2026, 0, 1))).toBe("Enero 2026")
  })

  it("addCalendarMonths moves to the first day of the target month (no day overflow, crosses years)", () => {
    expect(toPeriodoKey(addCalendarMonths(new Date(2026, 2, 31), -1))).toBe("2026-02")
    expect(addCalendarMonths(new Date(2026, 2, 31), -1).getDate()).toBe(1)
    expect(toPeriodoKey(addCalendarMonths(new Date(2026, 11, 15), 1))).toBe("2027-01")
    expect(toPeriodoKey(addCalendarMonths(new Date(2026, 0, 15), -1))).toBe("2025-12")
  })

  it("isSameCalendarMonth compares year and month only", () => {
    expect(isSameCalendarMonth(new Date(2026, 5, 1), new Date(2026, 5, 30))).toBe(true)
    expect(isSameCalendarMonth(new Date(2026, 5, 1), new Date(2025, 5, 1))).toBe(false)
  })
})
