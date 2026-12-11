import { AlertCircle, Banknote, CalendarCheck, Users, type LucideIcon } from "lucide-react"
import type { CollectionReport, DueReport } from "@/api/types"
import { formatBDT } from "@/features/students/format"

interface Card {
  title: string
  value: string
  note: string
  icon: LucideIcon
  tone: string
}

const UNAVAILABLE = "—"

/** Every figure is a value the backend reported. `undefined` means that report did not load: shown as unavailable. */
export function SummaryCards({ due, today }: { due?: DueReport; today?: CollectionReport }) {
  const cards: Card[] = [
    { title: "Total Students", value: due ? String(due.programs.reduce((n, p) => n + p.studentCount, 0)) : UNAVAILABLE, note: "Admitted at this branch", icon: Users, tone: "bg-blue-50 text-blue-600" },
    { title: "Total Collection", value: due ? formatBDT(due.totalPaid) : UNAVAILABLE, note: "Paid by this branch's students, net of reversals", icon: Banknote, tone: "bg-emerald-50 text-emerald-600" },
    { title: "Total Outstanding Due", value: due ? formatBDT(due.totalOutstandingDue) : UNAVAILABLE, note: "Awaiting payment", icon: AlertCircle, tone: "bg-amber-50 text-amber-600" },
    { title: "Today's Collection", value: today ? formatBDT(today.summary.netCollection) : UNAVAILABLE, note: "Net of reversals, collected at this branch today", icon: CalendarCheck, tone: "bg-indigo-50 text-indigo-600" },
  ]
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {cards.map(({ title, value, note, icon: Icon, tone }) => (
        <div key={title} className="rounded-xl border bg-card p-4 shadow-sm sm:p-5 transition-shadow hover:shadow-md">
          <div className="flex items-start justify-between">
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <span className={`hidden size-9 items-center justify-center rounded-lg sm:flex ${tone}`}>
              <Icon className="size-4.5" />
            </span>
          </div>
          <p className="mt-2 text-xl font-semibold sm:mt-3 sm:text-3xl tracking-tight tabular-nums">{value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{value === UNAVAILABLE ? "Unavailable right now" : note}</p>
        </div>
      ))}
    </div>
  )
}
