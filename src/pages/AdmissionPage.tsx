import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { Dialog } from "@base-ui/react/dialog"
import { ArrowLeft, Check, CheckCircle2, Info, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/PageHeader"
import { formatBDT } from "@/features/students/format"
import { admissionPrograms } from "@/features/admission/mockData"
import { finalPayable, totalCourseFee, totalDiscount, validateDiscount } from "@/features/admission/calc"
import { cn } from "@/lib/utils"

const inputCls =
  "h-9 w-full rounded-lg border bg-background px-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20"

type Errors = Partial<Record<"name" | "mobile" | "program" | "courses" | "discount", string>>

function Field({ label, error, hint, children, htmlFor }: {
  label: string; error?: string; hint?: string; children: React.ReactNode; htmlFor: string
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium">{label}</label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="mt-1.5 text-xs text-destructive">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  )
}

function Section({ step, title, children }: { step: string; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border bg-card p-5 shadow-sm">
      <h3 className="mb-4 flex items-center gap-2.5 text-sm font-semibold">
        <span className="flex size-6 items-center justify-center rounded-full bg-accent text-xs text-accent-foreground">{step}</span>
        {title}
      </h3>
      {children}
    </section>
  )
}

export default function AdmissionPage() {
  const navigate = useNavigate()
  const [name, setName] = useState("")
  const [mobile, setMobile] = useState("")
  const [programId, setProgramId] = useState("")
  const [selected, setSelected] = useState<string[]>([])
  const [discountText, setDiscountText] = useState("0")
  const [errors, setErrors] = useState<Errors>({})
  const [submitted, setSubmitted] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [done, setDone] = useState<string | null>(null)

  const program = admissionPrograms.find((p) => p.id === programId)
  const courses = program?.courses ?? []
  // A Set-like filter guarantees no duplicates even if state is toggled twice.
  const chosen = courses.filter((c) => selected.includes(c.id))
  const discountError = validateDiscount(discountText)
  const percent = discountError ? 0 : Number(discountText)
  const fee = totalCourseFee(chosen)
  const discount = totalDiscount(fee, percent)
  const payable = finalPayable(fee, discount)

  const validate = (): Errors => {
    const e: Errors = {}
    if (!name.trim()) e.name = "Student full name is required."
    if (!mobile.trim()) e.mobile = "Mobile number is required."
    else if (!/^(?:\+?88)?01[3-9]\d{8}$/.test(mobile.replace(/[\s-]/g, "")))
      e.mobile = "Enter a valid Bangladeshi mobile number (e.g. 01712345678)."
    if (!programId) e.program = "Please select a program."
    else if (chosen.length === 0) e.courses = "Select at least one course."
    if (discountError) e.discount = discountError
    return e
  }
  // After first submit attempt, show errors live as the user fixes fields.
  const live = submitted ? validate() : errors

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  const onProgram = (id: string) => {
    setProgramId(id)
    setSelected([]) // courses belong to a program
  }

  const onSubmit = (ev: React.FormEvent) => {
    ev.preventDefault()
    setSubmitted(true)
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length === 0) setConfirmOpen(true)
  }

  const confirm = () => {
    setConfirmOpen(false)
    setDone(`Demo only: admission for ${name.trim()} was not saved. No backend is connected yet.`)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const reset = () => {
    setName(""); setMobile(""); setProgramId(""); setSelected([]); setDiscountText("0")
    setErrors({}); setSubmitted(false); setDone(null)
  }

  const invalid = (k: keyof Errors) => (live[k] ? true : undefined)

  return (
    <>
      <Link to="/students" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to Students
      </Link>
      <PageHeader
        title="New Student Admission"
        description="Register a student into a program and select their courses."
      />

      {done && (
        <div role="status" className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-600/20 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          <div className="flex-1">
            <p className="font-medium">Admission submitted (demo)</p>
            <p>{done}</p>
            <div className="mt-2 flex gap-2">
              <Button size="sm" variant="outline" onClick={reset}>Start another admission</Button>
              <Button size="sm" variant="outline" onClick={() => navigate("/students")}>Back to Students</Button>
            </div>
          </div>
          <button aria-label="Dismiss" onClick={() => setDone(null)} className="rounded p-0.5 hover:bg-white/60">
            <X className="size-4" />
          </button>
        </div>
      )}

      <form onSubmit={onSubmit} noValidate className="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-5">
          <Section step="A" title="Student Information">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Student Full Name *" htmlFor="name" error={live.name}>
                <input id="name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Rahim Chowdhury" aria-invalid={invalid("name")} aria-describedby={live.name ? "name-error" : undefined} />
              </Field>
              <Field label="Mobile Number *" htmlFor="mobile" error={live.mobile}>
                <input id="mobile" type="tel" inputMode="tel" className={inputCls} value={mobile} onChange={(e) => setMobile(e.target.value)}
                  placeholder="01XXXXXXXXX" aria-invalid={invalid("mobile")} aria-describedby={live.mobile ? "mobile-error" : undefined} />
              </Field>
            </div>
          </Section>

          <Section step="B" title="Program Selection">
            <Field label="Select Program *" htmlFor="program" error={live.program}
              hint={program ? `${courses.length} courses available in ${program.name}.` : "Courses appear after you choose a program."}>
              <select id="program" className={inputCls} value={programId} onChange={(e) => onProgram(e.target.value)}
                aria-invalid={invalid("program")} aria-describedby={live.program ? "program-error" : undefined}>
                <option value="">Choose a program…</option>
                {admissionPrograms.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
          </Section>

          <Section step="C" title="Course Selection">
            {!program ? (
              <p className="flex items-center gap-2 rounded-lg border border-dashed px-3 py-6 text-sm text-muted-foreground">
                <Info className="size-4 shrink-0" /> Select a program above to see its available courses.
              </p>
            ) : (
              <>
                <div className="mb-3 flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Available courses in {program.name}</span>
                  <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">
                    {chosen.length} of {courses.length} selected
                  </span>
                </div>
                <ul className="grid gap-2.5 sm:grid-cols-2" aria-label="Courses">
                  {courses.map((c) => {
                    const on = selected.includes(c.id)
                    return (
                      <li key={c.id}>
                        <button type="button" role="checkbox" aria-checked={on} onClick={() => toggle(c.id)}
                          className={cn(
                            "flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                            on ? "border-primary bg-accent/60 ring-1 ring-primary" : "bg-background hover:bg-muted",
                          )}>
                          <span className={cn("flex size-5 shrink-0 items-center justify-center rounded border",
                            on ? "border-primary bg-primary text-primary-foreground" : "border-input")}>
                            {on && <Check className="size-3.5" />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">{c.name}</span>
                            <span className="text-xs text-muted-foreground">{on ? "Selected" : "Not selected"}</span>
                          </span>
                          <span className="text-sm font-semibold tabular-nums">{formatBDT(c.fee)}</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
                {live.courses && <p role="alert" className="mt-2 text-xs text-destructive">{live.courses}</p>}
              </>
            )}
          </Section>

          <Section step="D" title="Discount">
            <div className="max-w-xs">
              <Field label="Discount Percentage" htmlFor="discount" error={live.discount} hint="0 to 100, up to two decimal places.">
                <div className="relative">
                  <input id="discount" inputMode="decimal" className={cn(inputCls, "pr-8")} value={discountText}
                    onChange={(e) => setDiscountText(e.target.value)}
                    aria-invalid={invalid("discount")} aria-describedby={live.discount ? "discount-error" : undefined} />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
                </div>
              </Field>
            </div>
          </Section>

          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" size="lg" onClick={() => navigate("/students")}>Cancel</Button>
            <Button type="submit" size="lg">Review &amp; Submit</Button>
          </div>
        </div>

        <aside className="rounded-xl border bg-card shadow-sm lg:sticky lg:top-20">
          <div className="rounded-t-xl bg-gradient-to-br from-primary to-primary/70 p-5 text-primary-foreground">
            <p className="text-xs uppercase tracking-wide opacity-80">Final Payable Amount</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums">{formatBDT(payable)}</p>
          </div>
          <div className="space-y-4 p-5 text-sm">
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Selected courses</p>
              {chosen.length === 0 ? (
                <p className="text-muted-foreground">No courses selected yet.</p>
              ) : (
                <ul className="space-y-1.5">
                  {chosen.map((c) => (
                    <li key={c.id} className="flex justify-between gap-3">
                      <span>{c.name}</span>
                      <span className="tabular-nums">{formatBDT(c.fee)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <dl className="space-y-2 border-t pt-4">
              <div className="flex justify-between"><dt className="text-muted-foreground">Total Course Fee</dt><dd className="tabular-nums">{formatBDT(fee)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted-foreground">Discount Percentage</dt><dd className="tabular-nums">{percent}%</dd></div>
              <div className="flex justify-between"><dt className="text-muted-foreground">Total Discount</dt><dd className="tabular-nums text-emerald-700">− {formatBDT(discount)}</dd></div>
              <div className="flex justify-between border-t pt-3 text-base font-semibold"><dt>Final Payable</dt><dd className="tabular-nums">{formatBDT(payable)}</dd></div>
            </dl>
          </div>
        </aside>
      </form>

      <Dialog.Root open={confirmOpen} onOpenChange={setConfirmOpen}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-foreground/40" />
          <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-card p-6 shadow-xl outline-none">
            <Dialog.Title className="text-lg font-semibold">Confirm admission</Dialog.Title>
            <Dialog.Description className="mt-1 text-sm text-muted-foreground">
              Please review the details. This is a UI demo: nothing will be saved.
            </Dialog.Description>
            <dl className="mt-4 space-y-1.5 text-sm">
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Student</dt><dd className="text-right font-medium">{name.trim()}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Mobile</dt><dd className="tabular-nums">{mobile.trim()}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Program</dt><dd>{program?.name}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Courses</dt><dd>{chosen.length}</dd></div>
              <div className="flex justify-between gap-4 border-t pt-2 font-semibold"><dt>Final Payable</dt><dd className="tabular-nums">{formatBDT(payable)}</dd></div>
            </dl>
            <div className="mt-6 flex justify-end gap-2">
              <Dialog.Close render={<Button variant="outline" size="lg" />}>Go back</Dialog.Close>
              <Button size="lg" onClick={confirm}>Confirm admission</Button>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}
