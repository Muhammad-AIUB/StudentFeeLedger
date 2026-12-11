import { Building2, CalendarDays } from "lucide-react"
import { CollectionChart } from "@/features/dashboard/CollectionChart"
import { MOCK_BRANCH } from "@/features/dashboard/mockData"
import { QuickActions } from "@/features/dashboard/QuickActions"
import { RecentTransactions } from "@/features/dashboard/RecentTransactions"
import { SummaryCards } from "@/features/dashboard/SummaryCards"

const today = new Date().toLocaleDateString("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
})

const chip = "inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-sm font-medium shadow-sm"

export default function DashboardPage() {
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
            {MOCK_BRANCH}
          </span>
          <span className={chip}>
            <CalendarDays className="size-4 text-primary" />
            {today}
          </span>
        </div>
      </div>

      <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
        Sample data shown for UI preview only. Figures are not real and will be replaced when the backend is connected.
      </p>

      <SummaryCards />

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <CollectionChart />
        </div>
        <QuickActions />
      </div>

      <RecentTransactions />
    </div>
  )
}
