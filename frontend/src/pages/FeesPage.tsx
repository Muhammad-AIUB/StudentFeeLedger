import { AlertCircle, Banknote, Building2, Receipt, Wallet } from "lucide-react"
import { getDueReport } from "@/api/endpoints"
import { useApi } from "@/api/useApi"
import { EmptyState } from "@/components/EmptyState"
import { PageHeader } from "@/components/PageHeader"
import { BranchRequired, ErrorView, LoadingView } from "@/components/StatusViews"
import { formatBDT } from "@/features/students/format"

export default function FeesPage() {
  return (
    <>
      <PageHeader title="Fees & Dues" description="Track fee records and outstanding balances." />
      <BranchRequired>{(branch) => <DueSummary branch={branch} />}</BranchRequired>
    </>
  )
}

function DueSummary({ branch }: { branch: { id: number; name: string } }) {
  const report = useApi((signal) => getDueReport(branch.id, signal), [branch.id])
  const data = report.data

  if (report.loading && !data) return <LoadingView label="Loading fees & dues…" />
  if (report.error && !data) return <ErrorView title="Could not load fees & dues" message={report.error.message} onRetry={report.reload} />
  if (!data) return null

  // Every figure is the backend's own total; nothing is recomputed here.
  const cards = [
    { title: "Total Payable", value: formatBDT(data.totalPayable), note: "After discounts, at admission", icon: Receipt, tone: "bg-blue-50 text-blue-600" },
    { title: "Total Paid", value: formatBDT(data.totalPaid), note: "Excludes reversed payments", icon: Banknote, tone: "bg-emerald-50 text-emerald-600" },
    { title: "Outstanding Due", value: formatBDT(data.totalOutstandingDue), note: "Awaiting payment", icon: AlertCircle, tone: "bg-amber-50 text-amber-600" },
  ]

  return (
    <>
      <div className="mb-5 flex flex-wrap gap-2 text-sm">
        <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 shadow-xs">
          <Building2 className="size-3.5 text-muted-foreground" />
          <span className="text-muted-foreground">Branch:</span>
          <span className="font-medium">{data.branchName}</span>
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map(({ title, value, note, icon: Icon, tone }) => (
          <div key={title} className="rounded-xl border bg-card p-5 shadow-sm">
            <div className="flex items-start justify-between">
              <p className="text-sm font-medium text-muted-foreground">{title}</p>
              <span className={`flex size-9 items-center justify-center rounded-lg ${tone}`}>
                <Icon className="size-4.5" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{note}</p>
          </div>
        ))}
      </div>

      <section className="mt-6 rounded-xl border bg-card shadow-sm">
        <div className="px-5 py-4">
          <h3 className="font-semibold">Dues by Program</h3>
          <p className="text-sm text-muted-foreground">
            Students admitted at this branch. Outstanding Due = Total Payable − payments that have not been reversed, wherever they were received.
          </p>
        </div>
        {data.programs.length === 0 ? (
          <div className="border-t p-4">
            <EmptyState icon={Wallet} title="No fee records yet" description={`No students have been admitted at ${data.branchName}.`} />
          </div>
        ) : (
          <div className="stack-narrow overflow-x-auto border-t">
            <table role="table" className="w-full min-w-[640px] text-sm">
              <thead role="rowgroup">
                <tr role="row" className="border-b bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th role="columnheader" className="px-5 py-2.5 font-medium">Program</th>
                  <th role="columnheader" className="px-3 py-2.5 text-right font-medium">Students</th>
                  <th role="columnheader" className="px-3 py-2.5 text-right font-medium">Total Payable</th>
                  <th role="columnheader" className="px-3 py-2.5 text-right font-medium">Total Paid</th>
                  <th role="columnheader" className="px-5 py-2.5 text-right font-medium">Outstanding Due</th>
                </tr>
              </thead>
              <tbody role="rowgroup" className="divide-y">
                {data.programs.map((p) => (
                  <tr role="row" key={p.programId}>
                    <td role="cell" data-label="Program" className="px-5 py-3 font-medium">{p.programName}</td>
                    <td role="cell" data-label="Students" className="px-3 py-3 text-right tabular-nums">{p.studentCount}</td>
                    <td role="cell" data-label="Total Payable" className="px-3 py-3 text-right tabular-nums">{formatBDT(p.totalPayable)}</td>
                    <td role="cell" data-label="Total Paid" className="px-3 py-3 text-right tabular-nums text-emerald-700">{formatBDT(p.totalPaid)}</td>
                    <td role="cell" data-label="Outstanding Due" className={`px-5 py-3 text-right font-medium tabular-nums ${p.outstandingDue > 0 ? "text-amber-700" : ""}`}>{formatBDT(p.outstandingDue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
