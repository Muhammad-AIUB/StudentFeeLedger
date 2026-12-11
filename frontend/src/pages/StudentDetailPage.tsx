import { useState } from "react"
import { Link, useLocation, useParams } from "react-router-dom"
import { CheckCircle2, Plus, UserX, X } from "lucide-react"
import { getStudent, receivePayment, reversePayment } from "@/api/endpoints"
import type { StudentDetail, StudentPayment } from "@/api/types"
import { useApi } from "@/api/useApi"
import { Button } from "@/components/ui/button"
import { buttonVariants } from "@/components/ui/button-variants"
import { EmptyState } from "@/components/EmptyState"
import { ErrorView, LoadingView } from "@/components/StatusViews"
import { useBranch } from "@/features/branch/branchContext"
import { dhakaInputToDate, formatBDT } from "@/features/students/format"
import { paymentStatus } from "@/features/students/ledger"
import { FeeBreakdown } from "@/features/students/details/FeeBreakdown"
import { FinancialSummary } from "@/features/students/details/FinancialSummary"
import { PaymentLedger } from "@/features/students/details/PaymentLedger"
import { ProfileHeader } from "@/features/students/details/ProfileHeader"
import { ReceivePaymentDialog } from "@/features/students/details/ReceivePaymentDialog"
import { ReversePaymentDialog } from "@/features/students/details/ReversePaymentDialog"

export default function StudentDetailPage() {
  const { studentId = "" } = useParams()
  const query = useApi((signal) => getStudent(studentId, signal), [studentId])

  if (query.loading && !query.data) return <LoadingView label="Loading student…" />
  if (!query.data) {
    if (query.error?.status === 404 || !/^\d+$/.test(studentId)) {
      return (
        <div className="mx-auto max-w-lg py-16">
          <EmptyState icon={UserX} title="Student not found" description={`No student with ID "${studentId}" exists. It may have been mistyped or removed.`} />
          <div className="mt-4 text-center">
            <Link to="/students" className={buttonVariants({})}>Back to Students</Link>
          </div>
        </div>
      )
    }
    return <ErrorView title="Could not load student" message={query.error?.message ?? "Unknown error."} onRetry={query.reload} />
  }
  // key resets dialogs and notices when navigating between students.
  return <StudentDetailView key={query.data.id} student={query.data} reload={query.reload} />
}

function StudentDetailView({ student, reload }: { student: StudentDetail; reload: () => void }) {
  const location = useLocation()
  const { selected: branch } = useBranch()
  const [receiveOpen, setReceiveOpen] = useState(false)
  const [reversing, setReversing] = useState<StudentPayment | null>(null)
  const [toast, setToast] = useState<string | null>((location.state as { flash?: string } | null)?.flash ?? null)

  // Every figure below is the backend's. Nothing is added up or approved on the client.
  const due = student.due

  const receive = async (amount: number, receivedAtDhaka: string | null) => {
    if (!branch) throw new Error("no branch")
    try {
      const res = await receivePayment(student.id, {
        branchId: branch.id,
        amount,
        ...(receivedAtDhaka ? { receivedAt: dhakaInputToDate(receivedAtDhaka).toISOString() } : {}),
      })
      setReceiveOpen(false)
      setToast(`Payment of ${formatBDT(res.amount)} received. Receipt ${res.receiptNumber}. Remaining due: ${formatBDT(res.remainingDue)}.`)
      reload()
    } catch (err) {
      reload() // the due may have changed (e.g. another cashier paid): show the current figure
      throw err
    }
  }

  const reverse = async (paymentId: number, reason: string) => {
    try {
      const res = await reversePayment(paymentId, reason)
      setReversing(null)
      setToast(`Receipt ${res.payment.receiptNumber} (${formatBDT(res.payment.amount)}) was reversed. Remaining due: ${formatBDT(res.remainingDue)}.`)
      reload()
    } catch (err) {
      reload() // e.g. "already reversed": refresh so the ledger shows the true state
      throw err
    }
  }

  return (
    <>
      <ProfileHeader
        name={student.name}
        id={student.studentCode}
        mobile={student.mobile}
        program={student.programName}
        branch={student.branchName}
        admissionDate={student.createdAt}
        status={paymentStatus(student.totalPaid, student.due)}
        action={
          <Button
            size="lg"
            disabled={due <= 0 || !branch}
            title={!branch ? "Select your cashier branch in the top bar first" : undefined}
            onClick={() => { setToast(null); setReceiveOpen(true) }}
          >
            <Plus /> {due <= 0 ? "Fully Paid" : "Receive Payment"}
          </Button>
        }
      />

      {!branch && due > 0 && (
        <p role="status" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Select your cashier branch in the top bar to receive payments.
        </p>
      )}

      {toast && (
        <div role="status" className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-600/20 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          <CheckCircle2 className="size-4 shrink-0" />
          <span className="flex-1">{toast}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setToast(null)} className="rounded p-0.5 hover:bg-white/60">
            <X className="size-4" />
          </button>
        </div>
      )}

      <FinancialSummary courseFee={student.totalFee} discount={student.totalDiscount} paid={student.totalPaid} due={due} />
      <FeeBreakdown lines={student.courses} totalPayable={student.totalPayable} />
      <PaymentLedger payments={student.payments} reversals={student.reversals} onReverse={setReversing} />

      <ReceivePaymentDialog open={receiveOpen} onOpenChange={setReceiveOpen} due={due} branchName={branch?.name ?? ""} onConfirm={receive} />
      <ReversePaymentDialog payment={reversing} onClose={() => setReversing(null)} onConfirm={reverse} />
    </>
  )
}
