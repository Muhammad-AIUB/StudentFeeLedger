import { describe, expect, it } from "vitest"
import { sameName, validateBranch, validateFee } from "./validation"

describe("setup validation", () => {
  it("validates fees as non-negative whole taka", () => {
    expect(validateFee("0")).toBeNull()
    expect(validateFee("15000")).toBeNull()
    expect(validateFee("")).not.toBeNull()
    expect(validateFee("-1")).toMatch(/negative/)
    expect(validateFee("10.5")).not.toBeNull()
  })

  it("compares names ignoring case and extra spaces", () => {
    expect(sameName("  Dhanmondi  Branch", "dhanmondi branch")).toBe(true)
    expect(sameName("A", "B")).toBe(false)
  })

  it("requires branch name, code and city", () => {
    expect(validateBranch({ name: "", code: " ", city: "" })).toEqual({
      name: expect.any(String),
      code: expect.any(String),
      city: expect.any(String),
    })
    expect(validateBranch({ name: "Main", code: "MN", city: "Dhaka" })).toEqual({})
  })
})
