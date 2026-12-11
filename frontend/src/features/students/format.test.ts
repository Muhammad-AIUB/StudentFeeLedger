import { describe, expect, it } from "vitest"
import { dhakaDateKey, dhakaInputToDate, formatBDT, parseInstant, shiftDhakaDay } from "./format"

describe("format helpers", () => {
  it("formats taka with Indian digit grouping", () => {
    expect(formatBDT(0)).toBe("৳0")
    expect(formatBDT(1234567)).toBe("৳12,34,567")
    expect(formatBDT(-500)).toBe("−৳500")
  })

  it("treats offset-less backend timestamps as UTC", () => {
    expect(parseInstant("2026-12-12T10:00:00").toISOString()).toBe("2026-12-12T10:00:00.000Z")
    expect(parseInstant("2026-12-12T10:00:00+06:00").toISOString()).toBe("2026-12-12T04:00:00.000Z")
  })

  it("uses the Dhaka calendar day, not the UTC day", () => {
    // 20:00 UTC on the 11th is 02:00 on the 12th in Dhaka
    expect(dhakaDateKey(new Date("2026-12-11T20:00:00Z"))).toBe("2026-12-12")
    expect(dhakaDateKey(new Date("2026-12-11T17:59:59Z"))).toBe("2026-12-11")
  })

  it("converts datetime-local input as Dhaka wall time", () => {
    expect(dhakaInputToDate("2026-12-12T12:00").toISOString()).toBe("2026-12-12T06:00:00.000Z")
  })

  it("shifts Dhaka day keys across month and year ends", () => {
    expect(shiftDhakaDay("2026-12-01", -1)).toBe("2026-11-30")
    expect(shiftDhakaDay("2026-12-31", 1)).toBe("2027-01-01")
  })
})
