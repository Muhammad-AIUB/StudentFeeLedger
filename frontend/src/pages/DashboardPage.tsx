import { Building2, CalendarDays } from "lucide-react"
import { getCollectionReport, getDueReport } from "@/api/endpoints"
import type { CollectionReport } from "@/api/types"
import { useApi } from "@/api/useApi"
import { BranchRequired } from "@/components/StatusViews"
import { CollectionChart } from "@/features/dashboard/CollectionChart"
import { QuickActions } from "@/features/dashboard/QuickActions"
import { RecentTransactions } from "@/features/dashboard/RecentTransactions"
import { SummaryCards } from "@/features/dashboard/SummaryCards"
import { formatDhakaDay, formatDhakaShort, shiftDhakaDay, todayInDhaka } from "@/features/students/format"

const chip = "inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-sm font-medium shadow-sm"

export default function DashboardPage() {
  return <BranchRequired>{(branch) => <Dashboard branch={branch} />}</BranchRequired>
}

function Dashboard({ branch }: { branch: { id: number; name: string } }) {
  const today = todayInDhaka()
  const due = useApi((signal) => getDueReport(branch.id, signal), [branch.id])
  // One report per day, requested together; each day's net figure is the backend's own summary.
  const week = useApi(
    async (signal): Promise<CollectionReport[]> => {
      const days = Array.from({ length: 7 }, (_, i) => shiftDhakaDay(today, i - 6))
      return Promise.all(days.map((d) => getCollectionReport(branch.id, d, signal)))
    },
    [branch.id, today],
  )
  const todayReport = week.data?.[6]
  const trend = week.data?.map((r) => ({ day: formatDhakaShort(r.date), amount: r.summary.netCollection }))

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Dashboard</h2>
          <p className="mt-1 text-sm text-muted-foreground">Overview of student fees and collections.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className={chip}>
            <Building2 className="size-4 text-primary" />
            {branch.name}
          </span>
          <span className={chip}>
            <CalendarDays className="size-4 text-primary" />
            {formatDhakaDay(today)}
          </span>
        </div>
      </div>

      {(due.error || week.error) && (
        <p role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          <span>Some figures could not be loaded: {(due.error ?? week.error)?.message}</span>
          <button type="button" className="font-medium underline" onClick={() => { due.reload(); week.reload() }}>Retry</button>
        </p>
      )}

      <SummaryCards due={due.data} today={todayReport} />

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          {trend ? (
            <CollectionChart data={trend} />
          ) : (
            <section className="flex h-96 items-center justify-center rounded-xl border bg-card p-5 text-sm text-muted-foreground shadow-sm">
              {week.loading ? "Loading collection overview…" : "Collection overview unavailable."}
            </section>
          )}
        </div>
        <QuickActions />
      </div>

      {todayReport ? (
        <RecentTransactions transactions={todayReport.transactions.slice(0, 6)} />
      ) : (
        <section className="rounded-xl border bg-card p-5 text-sm text-muted-foreground shadow-sm">
          {week.loading ? "Loading today's transactions…" : "Today's transactions unavailable."}
        </section>
      )}
    </div>
  )
}
