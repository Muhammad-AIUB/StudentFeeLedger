import { useRef, useState } from "react"
import { BookOpen, Plus, Trash2, X } from "lucide-react"
import { ApiError, errorMessage } from "@/api/client"
import type { CreateProgramRequest, Program } from "@/api/types"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/EmptyState"
import { InlineError } from "@/components/StatusViews"
import { formatBDT } from "@/features/students/format"
import { Field, SuccessBanner, inputCls } from "./ui"
import { hasProgramErrors, validateProgram, type CourseDraft, type ProgramErrors } from "./validation"

let keySeq = 0
const blankCourse = (): CourseDraft => ({ key: `d${++keySeq}`, name: "", fee: "" })
const noErrors: ProgramErrors = { rows: {} }

export function ProgramSection({ programs, onCreate }: {
  programs: Program[]
  onCreate: (req: CreateProgramRequest) => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [courses, setCourses] = useState<CourseDraft[]>(() => [blankCourse()])
  const [errors, setErrors] = useState<ProgramErrors>(noErrors)
  const [success, setSuccess] = useState<string | null>(null)
  const [highlight, setHighlight] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const inFlight = useRef(false)

  const update = (key: string, patch: Partial<CourseDraft>) =>
    setCourses((cs) => cs.map((c) => (c.key === key ? { ...c, ...patch } : c)))

  const close = () => {
    setOpen(false)
    setName("")
    setCourses([blankCourse()])
    setErrors(noErrors)
    setFormError(null)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (inFlight.current) return
    const errs = validateProgram(name, courses)
    setErrors(errs)
    setFormError(null)
    if (hasProgramErrors(errs)) return
    const clean = name.trim()
    inFlight.current = true
    setPending(true)
    try {
      await onCreate({ name: clean, courses: courses.map((c) => ({ name: c.name.trim(), currentFee: Number(c.fee) })) })
      setSuccess(`Program "${clean}" was created with ${courses.length} course${courses.length === 1 ? "" : "s"}.`)
      setHighlight(clean)
      close()
    } catch (err) {
      if (err instanceof ApiError && err.hasFieldErrors) {
        // Backend keys look like "name", "courses" and "courses[2].currentFee".
        const next: ProgramErrors = { name: err.field("name"), courses: err.field("courses"), rows: {} }
        courses.forEach((c, i) => {
          const rowName = err.field(`courses[${i}].name`)
          const rowFee = err.field(`courses[${i}].currentFee`)
          if (rowName || rowFee) next.rows[c.key] = { name: rowName, fee: rowFee }
        })
        setErrors(next)
        if (!hasProgramErrors(next)) setFormError(err.message)
      } else if (err instanceof ApiError && err.status === 409) {
        setErrors({ name: err.message, rows: {} })
      } else {
        setFormError(errorMessage(err))
      }
    } finally {
      inFlight.current = false
      setPending(false)
    }
  }

  return (
    <section className="rounded-xl border bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div>
          <h3 className="font-semibold">Programs &amp; Courses</h3>
          <p className="text-sm text-muted-foreground">{programs.length} programs configured.</p>
        </div>
        {!open && (
          <Button size="lg" onClick={() => { setSuccess(null); setOpen(true) }}>
            <Plus /> Create Program
          </Button>
        )}
      </div>

      {success && <div className="px-5"><SuccessBanner message={success} onClose={() => setSuccess(null)} /></div>}

      {open && (
        <form onSubmit={submit} noValidate className="border-y bg-muted/30 px-5 py-4">
          <div className="max-w-sm">
            <Field label="Program name" htmlFor="pg-name" error={errors.name}>
              <input id="pg-name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!errors.name} placeholder="e.g. JSC Preparation" />
            </Field>
          </div>

          <p className="mb-2 mt-5 text-sm font-medium">Courses</p>
          <div className="space-y-3">
            {courses.map((c, i) => {
              const row = errors.rows[c.key] ?? {}
              return (
                <div key={c.key} className="grid items-start gap-3 sm:grid-cols-[1fr_11rem_auto]">
                  <Field label={`Course ${i + 1} name`} htmlFor={`${c.key}-n`} error={row.name}>
                    <input id={`${c.key}-n`} className={inputCls} value={c.name} onChange={(e) => update(c.key, { name: e.target.value })} aria-invalid={!!row.name} placeholder="e.g. Mathematics" />
                  </Field>
                  <Field label="Fee (৳)" htmlFor={`${c.key}-f`} error={row.fee}>
                    <input id={`${c.key}-f`} inputMode="numeric" className={inputCls} value={c.fee} onChange={(e) => update(c.key, { fee: e.target.value })} aria-invalid={!!row.fee} placeholder="0" />
                  </Field>
                  <Button type="button" variant="ghost" size="icon-lg" className="sm:mt-7" aria-label={`Remove course ${i + 1}`} disabled={courses.length === 1} onClick={() => setCourses((cs) => cs.filter((x) => x.key !== c.key))}>
                    <Trash2 />
                  </Button>
                </div>
              )
            })}
          </div>
          {errors.courses && <p role="alert" className="mt-2 text-xs text-destructive">{errors.courses}</p>}
          <Button type="button" variant="outline" size="lg" className="mt-3" onClick={() => setCourses((cs) => [...cs, blankCourse()])}>
            <Plus /> Add course
          </Button>

          <div className="mt-4"><InlineError message={formError} /></div>
          <div className="mt-5 flex gap-2">
            <Button type="submit" size="lg" disabled={pending}>{pending ? "Saving…" : "Save Program"}</Button>
            <Button type="button" variant="outline" size="lg" onClick={close} disabled={pending}><X /> Cancel</Button>
          </div>
        </form>
      )}

      {programs.length === 0 ? (
        <div className="border-t p-4">
          <EmptyState icon={BookOpen} title="No programs yet" description="Create a program and add its courses." />
        </div>
      ) : (
        <div className="grid gap-4 p-5 lg:grid-cols-2">
          {programs.map((p) => (
            <article key={p.id} className={`rounded-lg border p-4 ${highlight === p.name ? "border-emerald-500/50 bg-emerald-50/40" : ""}`}>
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-semibold">{p.name}</h4>
                <span className="text-xs text-muted-foreground">{p.courses.length} courses</span>
              </div>
              <ul className="mt-3 divide-y text-sm">
                {p.courses.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 py-1.5">
                    <span>{c.name}</span>
                    <span className="font-medium tabular-nums">{formatBDT(c.currentFee)}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
