/** Display helpers for the student ledger. All amounts are whole Bangladeshi Taka (৳). Totals come from the backend. */

export type StudentPaymentStatus = "paid" | "partial" | "due"

/** Badge only: classifies the backend's own paid/due figures, it does not recompute them. */
export const paymentStatus = (paid: number, due: number): StudentPaymentStatus =>
  due <= 0 ? "paid" : paid <= 0 ? "due" : "partial"

/**
 * Shape check only (positive whole taka). Whether the amount fits the current due is decided by the backend,
 * which re-reads the due under a lock; the UI never approves an amount on its own.
 */
export function validateAmount(raw: string): string | null {
  const v = raw.trim()
  if (v === "") return "Enter the payment amount."
  if (!/^\d+$/.test(v)) return "Amount must be a positive whole number (no decimals or symbols)."
  const n = Number(v)
  if (n <= 0) return "Amount must be greater than ৳0."
  if (!Number.isSafeInteger(n) || n > 2_147_483_647) return "Amount is too large."
  return null
}

/** Empty is allowed (the server uses the current time). Value is an Asia/Dhaka `datetime-local` string. */
export function validateReceivedAt(raw: string, now: number = Date.now()): string | null {
  if (raw === "") return null
  const t = dhakaInstant(raw)
  if (Number.isNaN(t)) return "Enter a valid date and time."
  if (t > now) return "Received At cannot be in the future."
  return null
}

function dhakaInstant(value: string): number {
  return new Date(`${value.length === 16 ? `${value}:00` : value}+06:00`).getTime()
}

export function validateReason(raw: string): string | null {
  const v = raw.trim()
  if (v === "") return "Enter a reason for the reversal."
  if (v.length > 500) return "Reason must be at most 500 characters."
  return null
}
