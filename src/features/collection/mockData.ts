// SAMPLE DATA FOR UI DEVELOPMENT ONLY. Not real transactions.
// Timestamps carry an explicit +06:00 (Asia/Dhaka) offset. Some sit close to
// midnight on purpose, to exercise Bangladesh-date handling.
// Reversals are separate records; the original payments are never edited.

import type { CollectionBranch, PaymentRecord, ReversalRecord } from "./report"

export const collectionBranches: CollectionBranch[] = [
  { id: "main", name: "Main Campus" },
  { id: "dhanmondi", name: "Dhanmondi Branch" },
  { id: "uttara", name: "Uttara Branch" },
  { id: "chattogram", name: "Chattogram Branch" },
]

export const mockPayments: PaymentRecord[] = [
  { id: "p01", receiptNo: "RCT-3001", studentName: "Rahim Uddin", amount: 12000, receivedAt: "2026-12-08T10:15:00+06:00", branchId: "main" },
  { id: "p02", receiptNo: "RCT-3002", studentName: "Nusrat Jahan", amount: 8500, receivedAt: "2026-12-08T11:40:00+06:00", branchId: "dhanmondi" },
  { id: "p03", receiptNo: "RCT-3003", studentName: "Tanvir Ahmed", amount: 15000, receivedAt: "2026-12-08T23:45:00+06:00", branchId: "main" }, // 17:45 UTC, still Dec 8 in Dhaka
  { id: "p04", receiptNo: "RCT-3004", studentName: "Sadia Rahman", amount: 6000, receivedAt: "2026-12-09T00:20:00+06:00", branchId: "uttara" }, // 18:20 UTC Dec 8, but Dec 9 in Dhaka
  { id: "p05", receiptNo: "RCT-3005", studentName: "Imran Hossain", amount: 9500, receivedAt: "2026-12-09T09:30:00+06:00", branchId: "main" },
  { id: "p06", receiptNo: "RCT-3006", studentName: "Farhana Akter", amount: 11000, receivedAt: "2026-12-09T14:05:00+06:00", branchId: "dhanmondi" },
  { id: "p07", receiptNo: "RCT-3007", studentName: "Mahmudul Hasan", amount: 7200, receivedAt: "2026-12-10T10:00:00+06:00", branchId: "chattogram" },
  { id: "p08", receiptNo: "RCT-3008", studentName: "Rahim Uddin", amount: 5000, receivedAt: "2026-12-10T12:25:00+06:00", branchId: "main" },
  { id: "p09", receiptNo: "RCT-3009", studentName: "Tasnim Sultana", amount: 13500, receivedAt: "2026-12-10T15:50:00+06:00", branchId: "uttara" },
  { id: "p10", receiptNo: "RCT-3010", studentName: "Nusrat Jahan", amount: 4000, receivedAt: "2026-12-11T09:10:00+06:00", branchId: "dhanmondi" },
  { id: "p11", receiptNo: "RCT-3011", studentName: "Arif Chowdhury", amount: 18000, receivedAt: "2026-12-11T11:35:00+06:00", branchId: "main" },
  { id: "p12", receiptNo: "RCT-3012", studentName: "Sadia Rahman", amount: 6500, receivedAt: "2026-12-11T16:20:00+06:00", branchId: "uttara" },
  { id: "p13", receiptNo: "RCT-3013", studentName: "Mahmudul Hasan", amount: 7200, receivedAt: "2026-12-11T17:45:00+06:00", branchId: "chattogram" },
  { id: "p14", receiptNo: "RCT-3014", studentName: "Imran Hossain", amount: 9500, receivedAt: "2026-12-12T09:05:00+06:00", branchId: "main" },
  { id: "p15", receiptNo: "RCT-3015", studentName: "Farhana Akter", amount: 10000, receivedAt: "2026-12-12T10:30:00+06:00", branchId: "dhanmondi" },
  { id: "p16", receiptNo: "RCT-3016", studentName: "Tasnim Sultana", amount: 8000, receivedAt: "2026-12-12T11:15:00+06:00", branchId: "uttara" },
  { id: "p17", receiptNo: "RCT-3017", studentName: "Arif Chowdhury", amount: 12500, receivedAt: "2026-12-12T12:40:00+06:00", branchId: "main" },
  { id: "p18", receiptNo: "RCT-3018", studentName: "Rahim Uddin", amount: 3500, receivedAt: "2026-12-12T13:55:00+06:00", branchId: "main" },
]

// Each reversal happens on a LATER date than its original payment and is
// reported under the original payment's branch.
export const mockReversals: ReversalRecord[] = [
  { id: "r01", paymentId: "p02", reversedAt: "2026-12-10T10:45:00+06:00", reason: "Wrong amount entered by cashier" },
  { id: "r02", paymentId: "p05", reversedAt: "2026-12-11T13:10:00+06:00", reason: "Duplicate entry for the same payment" },
  { id: "r03", paymentId: "p09", reversedAt: "2026-12-11T15:30:00+06:00", reason: "Cheque dishonoured by bank" },
  { id: "r04", paymentId: "p03", reversedAt: "2026-12-12T00:10:00+06:00", reason: "Payment recorded against wrong student" }, // late-night: Dec 12 in Dhaka
  { id: "r05", paymentId: "p10", reversedAt: "2026-12-12T11:00:00+06:00", reason: "Wrong amount entered by cashier" },
  { id: "r06", paymentId: "p07", reversedAt: "2026-12-12T14:20:00+06:00", reason: "Duplicate entry for the same payment" },
]
