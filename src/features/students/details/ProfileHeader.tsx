import { Link } from "react-router-dom"
import { ArrowLeft, Building2, CalendarDays, GraduationCap, Phone } from "lucide-react"
import { formatDate } from "../format"
import type { StudentPaymentStatus } from "../ledger"
import { StatusBadge } from "./statusBadges"

interface Props {
  name: string
  id: string
  mobile: string
  program: string
  branch: string
  admissionDate: string
  status: StudentPaymentStatus
  action: React.ReactNode
}

export function ProfileHeader({ name, id, mobile, program, branch, admissionDate, status, action }: Props) {
  const facts = [
    { icon: Phone, label: "Mobile", value: mobile },
    { icon: GraduationCap, label: "Program", value: program },
    { icon: Building2, label: "Admission branch", value: branch },
    { icon: CalendarDays, label: "Admission date", value: formatDate(admissionDate) },
  ]
  return (
    <>
      <Link to="/students" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to Students
      </Link>
      <section className="mb-6 rounded-xl border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-base font-semibold text-primary">
              {name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-2xl font-semibold tracking-tight">{name}</h2>
                <StatusBadge status={status} />
              </div>
              <p className="mt-0.5 font-mono text-xs text-muted-foreground">{id}</p>
            </div>
          </div>
          {action}
        </div>
        <dl className="mt-5 grid gap-4 border-t pt-4 sm:grid-cols-2 xl:grid-cols-4">
          {facts.map(({ icon: Icon, label, value }) => (
            <div key={label} className="flex items-center gap-3">
              <span className="flex size-8 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <Icon className="size-4" />
              </span>
              <div>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-sm font-medium tabular-nums">{value}</dd>
              </div>
            </div>
          ))}
        </dl>
      </section>
    </>
  )
}
