import { formatCurrency, formatDate } from "./format"
import { mockTransactions, type PaymentStatus } from "./mockData"

const statusStyle: Record<PaymentStatus, { label: string; cls: string }> = {
  paid: { label: "Paid", cls: "bg-emerald-50 text-emerald-700 ring-emerald-600/20" },
  partial: { label: "Partial", cls: "bg-amber-50 text-amber-700 ring-amber-600/20" },
  pending: { label: "Pending", cls: "bg-rose-50 text-rose-700 ring-rose-600/20" },
}

export function RecentTransactions() {
  return (
    <section className="rounded-xl border bg-card shadow-sm">
      <div className="p-5 pb-3">
        <h3 className="text-base font-semibold tracking-tight">Recent Transactions</h3>
        <p className="text-sm text-muted-foreground">Sample entries for layout preview</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-y bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="px-5 py-2.5 font-medium">Student</th>
              <th className="px-3 py-2.5 font-medium">Receipt No.</th>
              <th className="px-3 py-2.5 font-medium">Branch</th>
              <th className="px-3 py-2.5 text-right font-medium">Amount</th>
              <th className="px-3 py-2.5 font-medium">Payment Date</th>
              <th className="px-5 py-2.5 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {mockTransactions.map((t) => (
              <tr key={t.id} className="transition-colors hover:bg-muted/40">
                <td className="px-5 py-3 font-medium">{t.student}</td>
                <td className="px-3 py-3 font-mono text-xs text-muted-foreground">{t.receipt}</td>
                <td className="px-3 py-3 text-muted-foreground">{t.branch}</td>
                <td className="px-3 py-3 text-right font-medium tabular-nums">{formatCurrency(t.amount)}</td>
                <td className="px-3 py-3 text-muted-foreground">{formatDate(t.date)}</td>
                <td className="px-5 py-3">
                  <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${statusStyle[t.status].cls}`}>
                    {statusStyle[t.status].label}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
