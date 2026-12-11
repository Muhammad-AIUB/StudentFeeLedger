import { useState } from "react"
import { Link, useParams } from "react-router-dom"
import { CheckCircle2, Plus, UserX } from "lucide-react"
import { Button, buttonVariants } from "@/components/ui/button"
import { EmptyState } from "@/components/EmptyState"
import { getStudentDetail, type StudentDetail } from "@/features/students/detailData"
import {
  outstandingDue,
  paymentStatus,
  totalCourseFee,
  totalDiscount,
  totalPaid,
  totalPayable,
  type Payment,
} from "@/features/students/ledger"
import { FeeBreakdown } from "@/features/students/details/FeeBreakdown"
import { FinancialSummary } from "@/features/students/details/FinancialSummary"
import { PaymentLedger } from "@/features/students/details/PaymentLedger"
import { ProfileHeader } from "@/features/students/details/ProfileHeader"
import { ReceivePaymentDialog } from "@/features/students/details/ReceivePaymentDialog"
import { ReversePaymentDialog } from "@/features/students/details/ReversePaymentDialog"

export default function StudentDetailPage() {
  const { studentId = "" } = useParams()
  const student = getStudentDetail(studentId)

  if (!student) {
    return (
      <div className="mx-auto max-w-lg py-16">
        <EmptyState
          icon={UserX}
          title="Student not found"
          description={`No student with ID "${studentId}" exists. It may have been mistyped or removed.`}
        />
        <div className="mt-4 text-center">
          <Link to="/students" className={buttonVariants({})}>Back to Students</Link>
        </div>
      </div>
    )
  }
  // key resets demo state when navigating between students.
  return <StudentDetailView key={student.id} student={student} />
}

function StudentDetailView({ student }: { student: StudentDetail }) {
  // Local demo state only. Nothing is persisted.
  const [payments, setPayments] = useState<Payment[]>(student.payments)
  const [receiveOpen, setReceiveOpen] = useState(false)
  const [reversing, setReversing] = useState<Payment | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const payable = totalPayable(student.feeLines)
  const paid = totalPaid(payments)
  const due = outstandingDue(payable, paid)

  const receive = (amount: number, receivedAt: string | null) => {
    setPayments((prev) => [
      {
        id: `demo-${Date.now()}`,
        receiptNo: `DEMO-${String(prev.filter((p) => p.demo).length + 1).padStart(4, "0")}`,
        amount,
        receivedAt: receivedAt ?? new Date().toISOString(),
        branch: student.branch,
        demo: true,
      },
      ...prev,
    ].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt)))
    setReceiveOpen(false)
    setToast("Demo payment added to the ledger. Not saved to a server.")
  }

  const reverse = (id: string, reason: string) => {
    setPayments((prev) =>
      prev.map((p) => (p.id === id && !p.reversal ? { ...p, reversal: { at: new Date().toISOString(), reason } } : p)),
    )
    setReversing(null)
    setToast("Demo reversal recorded. The payment remains in the ledger.")
  }

  return (
    <>
      <ProfileHeader
        {...student}
        status={paymentStatus(payable, paid)}
        action={
          <Button size="lg" disabled={due <= 0} onClick={() => { setToast(null); setReceiveOpen(true) }}>
            <Plus /> {due <= 0 ? "Fully Paid" : "Receive Payment"}
          </Button>
        }
      />

      {toast && (
        <div role="status" className="mb-4 flex items-center gap-2 rounded-lg border bg-accent px-3 py-2 text-sm text-accent-foreground">
          <CheckCircle2 className="size-4 shrink-0" />
          {toast}
        </div>
      )}

      <FinancialSummary
        courseFee={totalCourseFee(student.feeLines)}
        discount={totalDiscount(student.feeLines)}
        paid={paid}
        due={due}
      />
      <FeeBreakdown lines={student.feeLines} />
      <PaymentLedger payments={payments} onReverse={setReversing} />

      <ReceivePaymentDialog open={receiveOpen} onOpenChange={setReceiveOpen} due={due} onConfirm={receive} />
      <ReversePaymentDialog payment={reversing} onClose={() => setReversing(null)} onConfirm={reverse} />
    </>
  )
}
