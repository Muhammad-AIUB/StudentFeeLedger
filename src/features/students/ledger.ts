import type { StudentPaymentStatus } from "./mockData"

/** All amounts are whole Bangladeshi Taka (৳). */

export interface PaymentReversal {
  /** ISO timestamp of the reversal. */
  at: string
  reason: string
}

export interface Payment {
  id: string
  receiptNo: string
  amount: number
  /** ISO timestamp. */
  receivedAt: string
  branch: string
  /** Present only when the payment has been reversed. The payment itself is never altered. */
  reversal?: PaymentReversal
  /** True for payments created in this browser session (demo only). */
  demo?: boolean
}

export interface FeeLine {
  courseName: string
  originalFee: number
  discount: number
}

export const finalFee = (line: FeeLine): number => line.originalFee - line.discount

export const totalCourseFee = (lines: FeeLine[]): number =>
  lines.reduce((sum, l) => sum + l.originalFee, 0)

export const totalDiscount = (lines: FeeLine[]): number =>
  lines.reduce((sum, l) => sum + l.discount, 0)

export const totalPayable = (lines: FeeLine[]): number =>
  lines.reduce((sum, l) => sum + finalFee(l), 0)

/** Sum of non-reversed payments. */
export const totalPaid = (payments: Payment[]): number =>
  payments.reduce((sum, p) => (p.reversal ? sum : sum + p.amount), 0)

export const outstandingDue = (payable: number, paid: number): number => payable - paid

export const paymentStatus = (payable: number, paid: number): StudentPaymentStatus =>
  paid <= 0 ? "due" : paid >= payable ? "paid" : "partial"

/** Returns an error message, or null when the amount is valid. */
export function validateAmount(raw: string, due: number): string | null {
  const v = raw.trim()
  if (v === "") return "Enter the payment amount."
  if (!/^\d+$/.test(v)) return "Amount must be a positive whole number (no decimals or symbols)."
  const n = Number(v)
  if (n <= 0) return "Amount must be greater than ৳0."
  if (n > due) return `Amount cannot exceed the outstanding due of ৳${due.toLocaleString("en-IN")}.`
  return null
}

/** Empty is allowed (defaults to now). `datetime-local` value, e.g. 2026-12-12T10:30. */
export function validateReceivedAt(raw: string, now: number = Date.now()): string | null {
  if (raw === "") return null
  const t = new Date(raw).getTime()
  if (Number.isNaN(t)) return "Enter a valid date and time."
  if (t > now) return "Received At cannot be in the future."
  return null
}

export function validateReason(raw: string): string | null {
  const v = raw.trim()
  if (v === "") return "Enter a reason for the reversal."
  if (v.length < 5) return "Please give a little more detail (at least 5 characters)."
  return null
}
