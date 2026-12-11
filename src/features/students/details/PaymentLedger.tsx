import { Receipt, Undo2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/EmptyState"
import { formatBDT, formatDateTime } from "../format"
import type { Payment } from "../ledger"

interface Props {
  payments: Payment[]
  onReverse: (p: Payment) => void
}

export function PaymentLedger({ payments, onReverse }: Props) {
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
        <div className="overflow-x-auto border-t">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-5 py-2.5 font-medium">Receipt No.</th>
                <th className="px-3 py-2.5 text-right font-medium">Amount</th>
                <th className="px-3 py-2.5 font-medium">Received At</th>
                <th className="px-3 py-2.5 font-medium">Branch</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-5 py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {payments.map((p) => (
                <tr key={p.id} className={p.reversal ? "bg-rose-50/40 align-top" : "align-top"}>
                  <td className="px-5 py-3">
                    <span className="font-mono text-xs">{p.receiptNo}</span>
                    {p.demo && (
                      <span className="ml-2 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium uppercase text-blue-700">
                        Demo
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right font-medium tabular-nums">{formatBDT(p.amount)}</td>
                  <td className="px-3 py-3 text-muted-foreground">{formatDateTime(p.receivedAt)}</td>
                  <td className="px-3 py-3 text-muted-foreground">{p.branch}</td>
                  <td className="px-3 py-3">
                    {p.reversal ? (
                      <div>
                        <span className="inline-flex rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700 ring-1 ring-inset ring-rose-600/20">
                          Reversed
                        </span>
                        <p className="mt-1.5 text-xs text-muted-foreground">
                          Reversed on {formatDateTime(p.reversal.at)}
                        </p>
                        <p className="max-w-64 text-xs text-muted-foreground">Reason: {p.reversal.reason}</p>
                      </div>
                    ) : (
                      <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                        Paid
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-right">
                    {p.reversal ? (
                      <span className="text-xs text-muted-foreground">Already reversed</span>
                    ) : (
                      <Button variant="outline" size="sm" onClick={() => onReverse(p)}>
                        <Undo2 /> Reverse
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
