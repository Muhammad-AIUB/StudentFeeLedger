import { AlertCircle, Banknote, CalendarCheck, Users, type LucideIcon } from "lucide-react"
import { formatCurrency } from "./format"
import { mockSummary } from "./mockData"

interface Card {
  title: string
  value: string
  note: string
  icon: LucideIcon
  tone: string
}

const cards: Card[] = [
  { title: "Total Students", value: mockSummary.totalStudents.toLocaleString(), note: "Enrolled students", icon: Users, tone: "bg-blue-50 text-blue-600" },
  { title: "Total Collection", value: formatCurrency(mockSummary.totalCollection), note: "Collected to date", icon: Banknote, tone: "bg-emerald-50 text-emerald-600" },
  { title: "Total Outstanding Due", value: formatCurrency(mockSummary.totalOutstanding), note: "Awaiting payment", icon: AlertCircle, tone: "bg-amber-50 text-amber-600" },
  { title: "Today's Collection", value: formatCurrency(mockSummary.todayCollection), note: "Received today", icon: CalendarCheck, tone: "bg-indigo-50 text-indigo-600" },
]

export function SummaryCards() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map(({ title, value, note, icon: Icon, tone }) => (
        <div
          key={title}
          className="rounded-xl border bg-card p-5 shadow-sm transition-shadow hover:shadow-md"
        >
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
  )
}
