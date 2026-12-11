import type { StudentPaymentStatus } from "../mockData"

const styles: Record<StudentPaymentStatus, { label: string; cls: string }> = {
  paid: { label: "Paid", cls: "bg-emerald-50 text-emerald-700 ring-emerald-600/20" },
  partial: { label: "Partial", cls: "bg-amber-50 text-amber-700 ring-amber-600/20" },
  due: { label: "Due", cls: "bg-rose-50 text-rose-700 ring-rose-600/20" },
}

export function StatusBadge({ status }: { status: StudentPaymentStatus }) {
  const s = styles[status]
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${s.cls}`}>
      {s.label}
    </span>
  )
}
