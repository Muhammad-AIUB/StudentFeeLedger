// SAMPLE DATA FOR UI DEVELOPMENT ONLY.
// Each student's fee lines are a FIXED admission-time snapshot. They are never
// recalculated from current course prices. Replace with API data later.

import { totalPaid, totalPayable, type FeeLine, type Payment } from "./ledger"
import { mockStudents, type Student } from "./mockData"

export interface StudentDetail extends Student {
  admissionDate: string
  feeLines: FeeLine[]
  payments: Payment[]
}

const COURSES: Record<string, string[]> = {
  "HSC Science": ["Physics", "Chemistry", "Higher Mathematics", "Biology"],
  "HSC Commerce": ["Accounting", "Business Organisation", "Finance & Banking"],
  "SSC Preparation": ["General Mathematics", "General Science", "English"],
  "Admission Test Prep": ["Mathematics", "English", "General Knowledge"],
  "English Spoken": ["Spoken English Foundation", "Fluency Practice"],
}

const REASONS = [
  "Wrong amount entered by cashier",
  "Duplicate entry for the same payment",
  "Cheque dishonoured by bank",
]

/** Splits `total` into whole-number parts using integer weights; the last part absorbs the remainder. */
function split(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0)
  const parts = weights.map((w) => Math.floor((total * w) / sum))
  parts[parts.length - 1] += total - parts.reduce((a, b) => a + b, 0)
  return parts
}

function snapshot(s: Student, index: number): StudentDetail {
  const names = COURSES[s.program] ?? ["Course"]
  const original = Math.ceil((s.totalPayable * (index % 3 === 0 ? 1 : 1.1)) / 500) * 500
  const weights = names.map((_, i) => 3 + ((i + index) % 3))
  const fees = split(original, weights)
  const discounts = split(original - s.totalPayable, weights)
  const feeLines: FeeLine[] = names.map((courseName, i) => ({
    courseName,
    originalFee: fees[i],
    discount: discounts[i],
  }))

  const month = String(1 + (index % 9)).padStart(2, "0")
  const admissionDate = `2026-${month}-${String(3 + (index % 20)).padStart(2, "0")}`

  // Valid (non-reversed) payments adding up to the student's recorded total paid.
  const count = s.totalPaid === 0 ? 0 : 1 + (index % 3)
  const amounts = count ? split(s.totalPaid, Array.from({ length: count }, (_, i) => 2 + i)) : []
  const payments: Payment[] = amounts.map((amount, i) => ({
    id: `${s.id}-p${i + 1}`,
    receiptNo: `RCT-${String(2000 + index * 4 + i)}`,
    amount,
    receivedAt: `2026-${month}-${String(5 + index % 20 + i * 3).padStart(2, "0")}T${String(10 + i).padStart(2, "0")}:30:00`,
    branch: i % 2 === 0 ? s.branch : "Main Campus",
  }))

  // Some students also have one reversed payment (kept in the ledger, excluded from totals).
  if (s.totalPaid > 0 && index % 4 === 1) {
    payments.push({
      id: `${s.id}-r1`,
      receiptNo: `RCT-${String(2000 + index * 4 + 3)}`,
      amount: 2000,
      receivedAt: `2026-${month}-04T12:15:00`,
      branch: s.branch,
      reversal: { at: `2026-${month}-06T09:40:00`, reason: REASONS[index % REASONS.length] },
    })
  }
  payments.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))

  return { ...s, admissionDate: `${admissionDate}T00:00:00`, feeLines, payments }
}

const details: StudentDetail[] = mockStudents.map(snapshot)

export const getStudentDetail = (id: string): StudentDetail | undefined =>
  details.find((d) => d.id === id)

// Dev-time guard: the snapshot must agree with the Students list totals.
if (import.meta.env.DEV) {
  for (const d of details) {
    if (totalPayable(d.feeLines) !== d.totalPayable || totalPaid(d.payments) !== d.totalPaid) {
      console.warn(`Mock data mismatch for ${d.id}`)
    }
  }
}
