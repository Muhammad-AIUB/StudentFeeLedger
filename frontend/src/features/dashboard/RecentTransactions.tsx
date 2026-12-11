import type { CollectionTransaction } from "@/api/types"
import { formatBDT, formatDateTime } from "@/features/students/format"

export function RecentTransactions({ transactions }: { transactions: CollectionTransaction[] }) {
  return (
    <section className="rounded-xl border bg-card shadow-sm">
      <div className="p-5 pb-3">
        <h3 className="text-base font-semibold tracking-tight">Today's Transactions</h3>
        <p className="text-sm text-muted-foreground">Latest payments and reversals at this branch today</p>
      </div>
      {transactions.length === 0 ? (
        <p className="border-t px-5 py-8 text-center text-sm text-muted-foreground">No transactions at this branch today.</p>
      ) : (
        <div className="stack-narrow overflow-x-auto">
          <table role="table" className="w-full min-w-[640px] text-sm">
            <thead role="rowgroup">
              <tr role="row" className="border-y bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th role="columnheader" className="px-5 py-2.5 font-medium">Student</th>
                <th role="columnheader" className="px-3 py-2.5 font-medium">Receipt No.</th>
                <th role="columnheader" className="px-3 py-2.5 font-medium">Type</th>
                <th role="columnheader" className="px-3 py-2.5 text-right font-medium">Amount</th>
                <th role="columnheader" className="px-5 py-2.5 font-medium">Date &amp; Time</th>
              </tr>
            </thead>
            <tbody role="rowgroup" className="divide-y">
              {transactions.map((t) => {
                const rev = t.type === "Reversal"
                return (
                  <tr role="row" key={`${t.type}-${t.receiptNumber}-${t.transactionAt}`} className="transition-colors hover:bg-muted/40">
                    <td role="cell" data-label="Student" className="px-5 py-3 font-medium">{t.studentName}</td>
                    <td role="cell" data-label="Receipt No." className="px-3 py-3 font-mono text-xs text-muted-foreground">{t.receiptNumber}</td>
                    <td role="cell" data-label="Type" className="px-3 py-3">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${rev ? "bg-rose-50 text-rose-700 ring-rose-600/20" : "bg-emerald-50 text-emerald-700 ring-emerald-600/20"}`}>
                        {rev ? "Reversal" : "Payment"}
                      </span>
                    </td>
                    <td role="cell" data-label="Amount" className={`px-3 py-3 text-right font-medium tabular-nums ${rev ? "text-rose-700" : ""}`}>
                      {rev ? "− " : ""}{formatBDT(t.amount)}
                    </td>
                    <td role="cell" data-label="Date & Time" className="px-5 py-3 text-muted-foreground">{formatDateTime(t.transactionAt)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
