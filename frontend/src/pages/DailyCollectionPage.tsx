import { useState } from "react"
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  ReceiptText,
  Scale,
  Undo2,
} from "lucide-react"
import { getCollectionReport } from "@/api/endpoints"
import { useApi } from "@/api/useApi"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/EmptyState"
import { PageHeader } from "@/components/PageHeader"
import { BranchRequired, ErrorView, LoadingView } from "@/components/StatusViews"
import { formatBDT, formatDateTime, formatDhakaDay, todayInDhaka } from "@/features/students/format"

const PAGE_SIZE = 8

const inputCls =
  "h-9 rounded-lg border bg-background px-2.5 text-sm outline-none transition-colors hover:bg-muted focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"

export default function DailyCollectionPage() {
  return (
    <>
      <PageHeader title="Daily Collection" description="Monitor branch-wise daily payments and reversals." />
      <BranchRequired>{(branch) => <Report branch={branch} />}</BranchRequired>
    </>
  )
}

function Report({ branch }: { branch: { id: number; name: string } }) {
  // Draft value lives in the form; the applied date drives the report. The branch is the global cashier branch.
  const [draftDate, setDraftDate] = useState(todayInDhaka)
  const [date, setDate] = useState(draftDate)
  const [page, setPage] = useState(1)

  const report = useApi((signal) => getCollectionReport(branch.id, date, signal), [branch.id, date])
  const entries = report.data?.transactions ?? []
  const summary = report.data?.summary

  const pageCount = Math.max(1, Math.ceil(entries.length / PAGE_SIZE))
  const current = Math.min(page, pageCount)
  const rows = entries.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  const apply = () => {
    if (!draftDate) return
    setDate(draftDate)
    setPage(1)
  }
  const today = () => {
    const t = todayInDhaka()
    setDraftDate(t)
    setDate(t)
    setPage(1)
  }
  const dirty = draftDate !== date
  const branchLabel = branch.name

  const cards = [
    { title: "Total Payments Received", value: summary ? formatBDT(summary.totalPaymentsReceived) : "—", note: "Money received on this date", icon: ArrowDownLeft, tone: "bg-emerald-50 text-emerald-600", valueCls: "" },
    { title: "Total Reversed", value: summary ? `− ${formatBDT(summary.totalReversed)}` : "—", note: "Payments reversed on this date", icon: Undo2, tone: "bg-rose-50 text-rose-600", valueCls: "text-rose-700" },
    { title: "Net Collection", value: summary ? formatBDT(summary.netCollection) : "—", note: "Payments received − reversed", icon: Scale, tone: "bg-indigo-50 text-indigo-600", valueCls: "" },
    { title: "Transactions", value: summary ? String(summary.transactionCount) : "—", note: "Payments and reversals", icon: ListChecks, tone: "bg-blue-50 text-blue-600", valueCls: "" },
  ]

  return (
    <>
      <div className="mb-5 flex flex-wrap gap-2 text-sm">
        <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 shadow-xs">
          <Building2 className="size-3.5 text-muted-foreground" />
          <span className="text-muted-foreground">Branch:</span>
          <span className="font-medium">{branchLabel}</span>
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 shadow-xs">
          <CalendarDays className="size-3.5 text-muted-foreground" />
          <span className="text-muted-foreground">Report date:</span>
          <span className="font-medium">{formatDhakaDay(date)}</span>
          <span className="text-xs text-muted-foreground">(Asia/Dhaka)</span>
        </span>
      </div>

      <form
        className="mb-5 flex flex-wrap items-end gap-3 rounded-xl border bg-card p-4 shadow-sm"
        onSubmit={(e) => {
          e.preventDefault()
          apply()
        }}
      >
        <label className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground">
          Report date (Bangladesh)
          <input type="date" required className={`${inputCls} text-foreground`} value={draftDate} onChange={(e) => setDraftDate(e.target.value)} />
        </label>
        <Button type="submit" size="lg" disabled={!draftDate}>Apply Filters</Button>
        <Button type="button" variant="outline" size="lg" onClick={today}>Today</Button>
        {dirty && <span className="pb-2 text-xs text-amber-600">Filters changed — click Apply to update.</span>}
      </form>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {cards.map(({ title, value, note, icon: Icon, tone, valueCls }) => (
          <div key={title} className="rounded-xl border bg-card p-4 shadow-sm sm:p-5">
            <div className="flex items-start justify-between">
              <p className="text-sm font-medium text-muted-foreground">{title}</p>
              <span className={`hidden size-9 items-center justify-center rounded-lg sm:flex ${tone}`}>
                <Icon className="size-4.5" />
              </span>
            </div>
            <p className={`mt-2 text-xl font-semibold sm:mt-3 sm:text-3xl tracking-tight tabular-nums ${valueCls}`}>{value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{note}</p>
          </div>
        ))}
      </div>

      <section className="mt-6 rounded-xl border bg-card shadow-sm">
        <div className="px-5 py-4">
          <h3 className="font-semibold">Collection Transactions</h3>
          <p className="text-sm text-muted-foreground">
            Reversals are listed on the day they happen, under the original payment's branch. The original payment stays on its own day.
          </p>
        </div>
        {report.loading && !report.data ? (
          <div className="border-t p-4"><LoadingView label="Loading report…" /></div>
        ) : report.error && !report.data ? (
          <div className="border-t p-4"><ErrorView title="Could not load the collection report" message={report.error.message} onRetry={report.reload} /></div>
        ) : entries.length === 0 ? (
          <div className="border-t p-4">
            <EmptyState
              icon={Banknote}
              title="No transactions for this selection"
              description={`No payments or reversals for ${branchLabel} on ${formatDhakaDay(date)}. Try another date or branch.`}
            />
          </div>
        ) : (
          <div className="stack-wide overflow-x-auto border-t">
            <table role="table" className="w-full min-w-[920px] text-sm">
              <thead role="rowgroup">
                <tr role="row" className="border-b bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th role="columnheader" className="px-5 py-2.5 font-medium">Type</th>
                  <th role="columnheader" className="px-3 py-2.5 font-medium">Receipt No.</th>
                  <th role="columnheader" className="px-3 py-2.5 font-medium">Student</th>
                  <th role="columnheader" className="px-3 py-2.5 text-right font-medium">Amount</th>
                  <th role="columnheader" className="px-3 py-2.5 font-medium">Date &amp; Time</th>
                  <th role="columnheader" className="px-3 py-2.5 font-medium">Cashier Branch</th>
                  <th role="columnheader" className="px-5 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody role="rowgroup" className="divide-y">
                {rows.map((e) => {
                  const rev = e.type === "Reversal"
                  return (
                    <tr role="row" key={`${e.type}-${e.receiptNumber}-${e.transactionAt}`} className={`align-top ${rev ? "bg-rose-50/40" : ""}`}>
                      <td role="cell" data-label="Type" className="px-5 py-3">
                        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${rev ? "bg-rose-50 text-rose-700 ring-rose-600/20" : "bg-emerald-50 text-emerald-700 ring-emerald-600/20"}`}>
                          {rev ? <ArrowUpRight className="size-3" /> : <ArrowDownLeft className="size-3" />}
                          {rev ? "Reversal" : "Payment"}
                        </span>
                      </td>
                      <td role="cell" data-label="Receipt No." className="px-3 py-3"><span className="font-mono text-xs">{e.receiptNumber}</span></td>
                      <td role="cell" data-label="Student" className="px-3 py-3 font-medium"><span>{e.studentName} <span className="font-mono text-xs font-normal text-muted-foreground">{e.studentCode}</span></span></td>
                      <td role="cell" data-label="Amount" className={`px-3 py-3 text-right font-medium tabular-nums ${rev ? "text-rose-700" : "text-emerald-700"}`}>
                        {rev ? "− " : "+ "}{formatBDT(e.amount)}
                      </td>
                      <td role="cell" data-label="Date & Time" className="px-3 py-3 text-muted-foreground">{formatDateTime(e.transactionAt)}</td>
                      <td role="cell" data-label="Cashier Branch" className="px-3 py-3 text-muted-foreground">{e.branchName}</td>
                      <td role="cell" data-label="Status" className="px-5 py-3">
                        {rev ? (
                          <div>
                            <span className="inline-flex rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700 ring-1 ring-inset ring-rose-600/20">Reversed</span>
                            <p className="mt-1.5 max-w-64 text-xs text-muted-foreground">Reason: {e.reversalReason}</p>
                            {e.originalPaymentAt && <p className="text-xs text-muted-foreground">Original payment: {formatDateTime(e.originalPaymentAt)}</p>}
                          </div>
                        ) : e.status === "Reversed" ? (
                          <span className="inline-flex rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700 ring-1 ring-inset ring-rose-600/20" title="Reversed by the end of this report day">
                            Reversed
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                            <ReceiptText className="size-3" /> Received
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {entries.length > PAGE_SIZE && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3 text-sm text-muted-foreground">
            <span>
              Showing {(current - 1) * PAGE_SIZE + 1}–{Math.min(current * PAGE_SIZE, entries.length)} of {entries.length} transactions
            </span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={current === 1} onClick={() => setPage(current - 1)}>
                <ChevronLeft /> Previous
              </Button>
              <span className="tabular-nums">Page {current} of {pageCount}</span>
              <Button variant="outline" size="sm" disabled={current === pageCount} onClick={() => setPage(current + 1)}>
                Next <ChevronRight />
              </Button>
            </div>
          </div>
        )}
      </section>
    </>
  )
}
