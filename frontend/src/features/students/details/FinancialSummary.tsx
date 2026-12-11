import { AlertCircle, Banknote, BadgePercent, Wallet } from "lucide-react"
import { formatBDT } from "../format"

interface Props {
  courseFee: number
  discount: number
  paid: number
  due: number
}

export function FinancialSummary({ courseFee, discount, paid, due }: Props) {
  const cards = [
    { title: "Total Course Fee", value: courseFee, note: "At admission", icon: Wallet, tone: "bg-blue-50 text-blue-600" },
    { title: "Total Discount", value: discount, note: "Granted at admission", icon: BadgePercent, tone: "bg-indigo-50 text-indigo-600" },
    { title: "Total Paid", value: paid, note: "Excludes reversed payments", icon: Banknote, tone: "bg-emerald-50 text-emerald-600" },
    { title: "Outstanding Due", value: due, note: due === 0 ? "Fully paid" : "Awaiting payment", icon: AlertCircle, tone: "bg-amber-50 text-amber-600" },
  ]
  return (
    <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {cards.map(({ title, value, note, icon: Icon, tone }) => (
        <div key={title} className="rounded-xl border bg-card p-4 shadow-sm sm:p-5">
          <div className="flex items-start justify-between">
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <span className={`hidden size-9 items-center justify-center rounded-lg sm:flex ${tone}`}>
              <Icon className="size-4.5" />
            </span>
          </div>
          <p className="mt-2 text-xl font-semibold sm:mt-3 sm:text-3xl tracking-tight tabular-nums">{formatBDT(value)}</p>
          <p className="mt-1 text-xs text-muted-foreground">{note}</p>
        </div>
      ))}
    </div>
  )
}
