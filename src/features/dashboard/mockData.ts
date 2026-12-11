// SAMPLE DATA FOR UI DEVELOPMENT ONLY.
// None of these figures are real business data. Replace with API data later.

export type PaymentStatus = "paid" | "partial" | "pending"

export interface Transaction {
  id: string
  student: string
  receipt: string
  branch: string
  amount: number
  date: string // ISO date
  status: PaymentStatus
}

export const MOCK_BRANCH = "Main Campus"

export const mockSummary = {
  totalStudents: 1248,
  totalCollection: 4825000,
  totalOutstanding: 1362500,
  todayCollection: 86500,
}

export const mockTrend = [
  { day: "Mon", amount: 62000 },
  { day: "Tue", amount: 94000 },
  { day: "Wed", amount: 71000 },
  { day: "Thu", amount: 118000 },
  { day: "Fri", amount: 83000 },
  { day: "Sat", amount: 45000 },
  { day: "Sun", amount: 86500 },
]

export const mockTransactions: Transaction[] = [
  { id: "1", student: "Student A", receipt: "RCP-0001", branch: "Main Campus", amount: 12500, date: "2026-12-12", status: "paid" },
  { id: "2", student: "Student B", receipt: "RCP-0002", branch: "Main Campus", amount: 6000, date: "2026-12-12", status: "partial" },
  { id: "3", student: "Student C", receipt: "RCP-0003", branch: "North Branch", amount: 15000, date: "2026-12-11", status: "paid" },
  { id: "4", student: "Student D", receipt: "RCP-0004", branch: "North Branch", amount: 3500, date: "2026-12-11", status: "pending" },
  { id: "5", student: "Student E", receipt: "RCP-0005", branch: "Main Campus", amount: 9800, date: "2026-12-10", status: "paid" },
  { id: "6", student: "Student F", receipt: "RCP-0006", branch: "Main Campus", amount: 4200, date: "2026-12-10", status: "partial" },
]
