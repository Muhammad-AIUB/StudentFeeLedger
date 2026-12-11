import { describe, expect, it } from "vitest"
import { paymentStatus, validateAmount, validateReason, validateReceivedAt } from "./ledger"

describe("ledger helpers", () => {
  it("classifies payment status from backend figures", () => {
    expect(paymentStatus(1000, 0)).toBe("paid")
    expect(paymentStatus(0, 1000)).toBe("due")
    expect(paymentStatus(400, 600)).toBe("partial")
  })

  it("accepts only positive whole taka amounts", () => {
    expect(validateAmount("5000")).toBeNull()
    expect(validateAmount("")).not.toBeNull()
    expect(validateAmount("0")).not.toBeNull()
    expect(validateAmount("12.5")).not.toBeNull()
    expect(validateAmount("-5")).not.toBeNull()
    expect(validateAmount("99999999999")).toMatch(/too large/)
  })

  it("rejects a received-at time in the future (Dhaka wall clock)", () => {
    const now = Date.parse("2026-12-12T06:00:00Z") // 12:00 in Dhaka
    expect(validateReceivedAt("", now)).toBeNull()
    expect(validateReceivedAt("2026-12-12T11:59", now)).toBeNull()
    expect(validateReceivedAt("2026-12-12T12:01", now)).toMatch(/future/)
    expect(validateReceivedAt("not-a-date", now)).toMatch(/valid/)
  })

  it("requires a reversal reason of at most 500 characters", () => {
    expect(validateReason("  ")).not.toBeNull()
    expect(validateReason("wrong student")).toBeNull()
    expect(validateReason("x".repeat(501))).not.toBeNull()
  })
})
