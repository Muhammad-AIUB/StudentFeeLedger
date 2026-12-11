import { Receipt, Undo2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/EmptyState"
import { formatBDT, formatDateTime } from "../format"
import type { StudentPayment, StudentReversal } from "@/api/types"

interface Props {
  payments: StudentPayment[]
  reversals: StudentReversal[]
  onReverse: (p: StudentPayment) => void
}

export function PaymentLedger({ payments: unsorted, reversals, onReverse }: Props) {
  const payments = [...unsorted].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt) || b.id - a.id)
  const reversalOf = new Map(reversals.map((r) => [r.paymentId, r]))
  return (
    <section className="rounded-xl border bg-card shadow-sm">
      <div className="px-5 py-4">
        <h3 className="font-semibold">Payment History</h3>
        <p className="text-sm text-muted-foreground">
          Every transaction is kept in the ledger. Reversed payments stay visible and are excluded from Total Paid.
        </p>
      </div>
      {payments.length === 0 ? (
        <div className="border-t p-4">
          <EmptyState icon={Receipt} title="No payments yet" description="Payments received for this student will appear here." />
        </div>
      ) : (
        <div className="stack-wide overflow-x-auto border-t">
          <table role="table" className="w-full min-w-[820px] text-sm">
            <thead role="rowgroup">
              <tr role="row" className="border-b bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th role="columnheader" className="px-5 py-2.5 font-medium">Receipt No.</th>
                <th role="columnheader" className="px-3 py-2.5 text-right font-medium">Amount</th>
                <th role="columnheader" className="px-3 py-2.5 font-medium">Received At</th>
                <th role="columnheader" className="px-3 py-2.5 font-medium">Status</th>
                <th role="columnheader" className="px-5 py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody role="rowgroup" className="divide-y">
              {payments.map((p) => {
                const reversal = reversalOf.get(p.id)
                return (
                <tr role="row" key={p.id} className={p.isReversed ? "bg-rose-50/40 align-top" : "align-top"}>
                  <td role="cell" data-label="Receipt No." className="px-5 py-3">
                    <span className="font-mono text-xs">{p.receiptNumber}</span>
                  </td>
                  <td role="cell" data-label="Amount" className="px-3 py-3 text-right font-medium tabular-nums">{formatBDT(p.amount)}</td>
                  <td role="cell" data-label="Received At" className="px-3 py-3 text-muted-foreground">{formatDateTime(p.receivedAt)}</td>
                  <td role="cell" data-label="Status" className="px-3 py-3">
                    {p.isReversed ? (
                      <div>
                        <span className="inline-flex rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700 ring-1 ring-inset ring-rose-600/20">
                          Reversed
                        </span>
                        {reversal && (
                          <>
                            <p className="mt-1.5 text-xs text-muted-foreground">
                              Reversed on {formatDateTime(reversal.reversedAt)}
                            </p>
                            <p className="max-w-64 text-xs text-muted-foreground">Reason: {reversal.reason}</p>
                          </>
                        )}
                      </div>
                    ) : (
                      <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                        Paid
                      </span>
                    )}
                  </td>
                  <td role="cell" data-label="" className="px-5 py-3 text-right">
                    {p.isReversed ? (
                      <span className="text-xs text-muted-foreground">Already reversed</span>
                    ) : (
                      <Button variant="outline" size="sm" onClick={() => onReverse(p)}>
                        <Undo2 /> Reverse
                      </Button>
                    )}
                  </td>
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
