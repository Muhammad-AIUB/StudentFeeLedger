// Mirrors backend/src/StudentFeeLedger.Api/Contracts/Dtos.cs. Amounts are whole Taka; timestamps are UTC ISO strings.

export interface Branch {
  id: number
  name: string
  code: string
  city: string
  createdAt: string
}
export interface CreateBranchRequest {
  name: string
  code: string
  city: string
}

export interface Course {
  id: number
  programId: number
  name: string
  currentFee: number
  updatedAt: string
}
export interface Program {
  id: number
  name: string
  createdAt: string
  courses: Course[]
}
export interface CreateProgramRequest {
  name: string
  courses: { name: string; currentFee: number }[]
}

export interface CreateStudentRequest {
  name: string
  mobile: string
  branchId: number
  programId: number
  courseIds: number[]
  discountPercent: number
}

export interface StudentCourse {
  courseId: number
  courseName: string
  fee: number
  discountAmount: number
  payableAmount: number
}
export interface StudentPayment {
  id: number
  receiptNumber: string
  amount: number
  receivedAt: string
  createdAt: string
  isReversed: boolean
}
export interface StudentReversal {
  id: number
  paymentId: number
  receiptNumber: string
  amount: number
  reason: string
  reversedAt: string
}
export interface StudentDetail {
  id: number
  studentCode: string
  name: string
  mobile: string
  branchId: number
  branchName: string
  programId: number
  programName: string
  discountPercent: number
  totalFee: number
  totalDiscount: number
  totalPayable: number
  totalPaid: number
  due: number
  createdAt: string
  courses: StudentCourse[]
  payments: StudentPayment[]
  reversals: StudentReversal[]
}
export interface StudentListItem {
  id: number
  studentCode: string
  name: string
  mobile: string
  programName: string
  totalPayable: number
  totalPaid: number
  due: number
}

export interface CreatePaymentRequest {
  branchId: number
  amount: number
  /** ISO-8601 instant. A value without an offset is read as UTC by the backend, so always send an offset. */
  receivedAt?: string
}
export interface CreatePaymentResponse {
  paymentId: number
  studentId: number
  branchId: number
  receiptNumber: string
  amount: number
  receivedAt: string
  remainingDue: number
}
export interface ReversePaymentResponse {
  payment: { paymentId: number; studentId: number; branchId: number; receiptNumber: string; amount: number; receivedAt: string }
  reversal: { reversalId: number; reason: string; reversedAt: string }
  remainingDue: number
}

export interface CollectionSummary {
  totalPaymentsReceived: number
  totalReversed: number
  netCollection: number
  transactionCount: number
}
export interface CollectionTransaction {
  type: "Payment" | "Reversal"
  receiptNumber: string
  studentId: number
  studentCode: string
  studentName: string
  amount: number
  transactionAt: string
  branchId: number
  branchName: string
  status: "Received" | "Reversed"
  reversalReason: string | null
  originalPaymentAt: string | null
}
export interface CollectionReport {
  branchId: number
  branchName: string
  date: string
  timeZone: string
  fromUtc: string
  toUtc: string
  summary: CollectionSummary
  transactions: CollectionTransaction[]
}

export interface DueReportProgramRow {
  programId: number
  programName: string
  studentCount: number
  totalPayable: number
  totalPaid: number
  outstandingDue: number
}
export interface DueReport {
  reportType: string
  branchId: number
  branchName: string
  totalPayable: number
  totalPaid: number
  totalOutstandingDue: number
  programs: DueReportProgramRow[]
}
