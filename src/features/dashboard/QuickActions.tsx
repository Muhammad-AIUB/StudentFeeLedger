import { CalendarDays, CreditCard, UserPlus, Users, type LucideIcon } from "lucide-react"
import { Link } from "react-router-dom"

interface Action {
  label: string
  icon: LucideIcon
  to?: string // undefined = page not built yet
}

// Only /students and /fees exist today; the rest are disabled until their pages are built.
const actions: Action[] = [
  { label: "New Admission", icon: UserPlus },
  { label: "Receive Payment", icon: CreditCard, to: "/fees" },
  { label: "View Students", icon: Users, to: "/students" },
  { label: "Daily Collection", icon: CalendarDays },
]

const base = "flex items-center gap-3 rounded-lg border px-3.5 py-3 text-sm font-medium"

export function QuickActions() {
  return (
    <section className="rounded-xl border bg-card p-5 shadow-sm">
      <h3 className="mb-4 text-base font-semibold tracking-tight">Quick Actions</h3>
      <div className="space-y-2.5">
        {actions.map(({ label, icon: Icon, to }) => {
          const content = (
            <>
              <span className="flex size-8 items-center justify-center rounded-md bg-accent text-accent-foreground">
                <Icon className="size-4" />
              </span>
              <span className="flex-1">{label}</span>
              {!to && <span className="text-xs font-normal text-muted-foreground">Soon</span>}
            </>
          )
          return to ? (
            <Link key={label} to={to} className={`${base} transition-colors hover:border-primary/40 hover:bg-accent/50`}>
              {content}
            </Link>
          ) : (
            <div key={label} aria-disabled="true" className={`${base} cursor-not-allowed opacity-60`}>
              {content}
            </div>
          )
        })}
      </div>
    </section>
  )
}
