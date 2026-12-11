import { describe, expect, it } from "vitest"
import { finalPayable, totalCourseFee, totalDiscount, validateDiscount } from "./calc"

describe("admission calc", () => {
  it("sums course fees", () => {
    expect(totalCourseFee([{ currentFee: 1000 }, { currentFee: 2500 }])).toBe(3500)
    expect(totalCourseFee([])).toBe(0)
  })

  it("rounds half up without floating point error", () => {
    expect(totalDiscount(1000, 12.35)).toBe(124) // 123.5 -> 124
    expect(totalDiscount(1000, 10)).toBe(100)
    expect(totalDiscount(1000, 0)).toBe(0)
    expect(totalDiscount(1000, 100)).toBe(1000)
    expect(totalDiscount(333, 33.33)).toBe(111) // 110.99 -> 111
  })

  it("computes final payable", () => {
    expect(finalPayable(1000, 124)).toBe(876)
  })

  it("validates discount text", () => {
    expect(validateDiscount("")).not.toBeNull()
    expect(validateDiscount("abc")).not.toBeNull()
    expect(validateDiscount("-1")).not.toBeNull()
    expect(validateDiscount("12.345")).toMatch(/two decimal/)
    expect(validateDiscount("100.01")).toMatch(/more than 100/)
    expect(validateDiscount("0")).toBeNull()
    expect(validateDiscount("12.35")).toBeNull()
    expect(validateDiscount("100")).toBeNull()
  })
})
