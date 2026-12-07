import { describe, it, expect } from "vitest"
import { getChartBarDensity } from "@/lib/chart-bar-density"

describe("getChartBarDensity", () => {
  it("keeps the tooltip disabled for dense monthly charts by default (existing behavior)", () => {
    expect(getChartBarDensity(31, false).showTooltip).toBe(false)
  })

  it("forces the tooltip on for daily bars when requested (31 bars, desktop and mobile)", () => {
    expect(getChartBarDensity(31, false, { forceTooltip: true }).showTooltip).toBe(true)
    expect(getChartBarDensity(31, true, { forceTooltip: true }).showTooltip).toBe(true)
  })

  it("does not show bar labels on dense charts even with forceTooltip", () => {
    expect(getChartBarDensity(31, false, { forceTooltip: true }).showBarLabels).toBe(false)
  })
})
