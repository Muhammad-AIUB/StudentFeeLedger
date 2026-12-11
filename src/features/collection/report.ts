// Daily collection report logic. No UI here.
// All calendar-date decisions use Asia/Dhaka explicitly, never the browser's local zone.

export const REPORT_TZ = "Asia/Dhaka"

export interface CollectionBranch {
  id: string
  name: string
}

/** An immutable payment record. Reversing it later never modifies this record. */
export interface PaymentRecord {
  id: string
  receiptNo: string
  studentName: string
  amount: number
  /** ISO-8601 instant with explicit offset. */
  receivedAt: string
  branchId: string
}

/** A separate reversal record that points at the original payment. */
export interface ReversalRecord {
  id: string
  paymentId: string
  /** ISO-8601 instant with explicit offset. */
  reversedAt: string
  reason: string
}

export type TransactionType = "payment" | "reversal"

export interface CollectionEntry {
  key: string
  type: TransactionType
  receiptNo: string
  studentName: string
  amount: number
  at: string
  branchId: string
  /** Reversal entries only. */
  reason?: string
  /** Reversal entries only: when the original payment was received. */
  originalReceivedAt?: string
}

export interface CollectionSummary {
  totalPayments: number
  totalReversed: number
  net: number
  transactionCount: number
}

const dateFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: REPORT_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

/** Bangladesh calendar date (YYYY-MM-DD) of an instant. */
export const dhakaDateKey = (instant: string | Date): string =>
  dateFmt.format(typeof instant === "string" ? new Date(instant) : instant)

export const todayInDhaka = (): string => dhakaDateKey(new Date())

const dayFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: REPORT_TZ,
  weekday: "short",
  day: "2-digit",
  month: "short",
  year: "numeric",
})

/** Formats a YYYY-MM-DD Dhaka calendar date. Anchored at noon UTC so no zone can shift the day. */
export const formatDhakaDay = (dateKey: string): string =>
  dayFmt.format(new Date(`${dateKey}T12:00:00Z`))

const dateTimeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: REPORT_TZ,
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
})

export const formatDhakaDateTime = (instant: string): string =>
  dateTimeFmt.format(new Date(instant))

/**
 * Builds the report entries for one Dhaka calendar date.
 * - A payment belongs to the Dhaka date of its receivedAt.
 * - A reversal belongs to the Dhaka date of its reversedAt (not the payment date)
 *   and takes the original payment's branch.
 * - Payments are never removed or altered because they were reversed later.
 */
export function buildDailyEntries(
  payments: PaymentRecord[],
  reversals: ReversalRecord[],
  dateKey: string,
  branchId: string, // "" = all branches
): CollectionEntry[] {
  const byId = new Map(payments.map((p) => [p.id, p]))
  const inBranch = (b: string) => !branchId || b === branchId
  const entries: CollectionEntry[] = []

  for (const p of payments) {
    if (dhakaDateKey(p.receivedAt) !== dateKey || !inBranch(p.branchId)) continue
    entries.push({
      key: p.id,
      type: "payment",
      receiptNo: p.receiptNo,
      studentName: p.studentName,
      amount: p.amount,
      at: p.receivedAt,
      branchId: p.branchId,
    })
  }

  for (const r of reversals) {
    const orig = byId.get(r.paymentId)
    if (!orig || dhakaDateKey(r.reversedAt) !== dateKey || !inBranch(orig.branchId)) continue
    entries.push({
      key: r.id,
      type: "reversal",
      receiptNo: orig.receiptNo,
      studentName: orig.studentName,
      amount: orig.amount,
      at: r.reversedAt,
      branchId: orig.branchId,
      reason: r.reason,
      originalReceivedAt: orig.receivedAt,
    })
  }

  // Newest first.
  return entries.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
}

export function summarize(entries: CollectionEntry[]): CollectionSummary {
  const totalPayments = entries.filter((e) => e.type === "payment").reduce((s, e) => s + e.amount, 0)
  const totalReversed = entries.filter((e) => e.type === "reversal").reduce((s, e) => s + e.amount, 0)
  return {
    totalPayments,
    totalReversed,
    net: totalPayments - totalReversed,
    transactionCount: entries.length,
  }
}
