// Client-side PREVIEW only (live summary while filling the form). The backend recalculates fee, discount and
// payable when the admission is saved, and its values are the ones stored and shown afterwards.

export const totalCourseFee = (courses: { currentFee: number }[]): number =>
  courses.reduce((sum, c) => sum + c.currentFee, 0)

/**
 * Round(totalFee × percent / 100), with exact .5 rounding upward.
 * Done in integer arithmetic (percent in hundredths) to avoid float errors
 * such as 1000 × 12.35 / 100 = 123.49999….
 */
export const totalDiscount = (totalFee: number, percent: number): number => {
  const hundredths = Math.round(percent * 100)
  return Math.floor((totalFee * hundredths + 5000) / 10000)
}

export const finalPayable = (totalFee: number, discount: number): number =>
  totalFee - discount

/** Returns an error message, or null when the discount text is valid. */
export function validateDiscount(raw: string): string | null {
  const v = raw.trim()
  if (v === "") return "Enter a discount percentage (use 0 for no discount)."
  if (!/^\d+(\.\d+)?$/.test(v)) return "Discount must be a number between 0 and 100."
  if (!/^\d+(\.\d{1,2})?$/.test(v)) return "Discount can have at most two decimal places."
  if (Number(v) > 100) return "Discount cannot be more than 100%."
  return null
}
