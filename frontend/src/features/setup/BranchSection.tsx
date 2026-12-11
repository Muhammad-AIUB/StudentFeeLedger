import { useRef, useState } from "react"
import { Building2, Plus, X } from "lucide-react"
import { ApiError, errorMessage } from "@/api/client"
import type { Branch, CreateBranchRequest } from "@/api/types"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/EmptyState"
import { InlineError } from "@/components/StatusViews"
import { Field, SuccessBanner, inputCls } from "./ui"
import { validateBranch, type BranchErrors } from "./validation"

export function BranchSection({ branches, onCreate }: {
  branches: Branch[]
  onCreate: (b: CreateBranchRequest) => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ name: "", code: "", city: "" })
  const [errors, setErrors] = useState<BranchErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const inFlight = useRef(false)
  const [success, setSuccess] = useState<string | null>(null)

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const close = () => {
    setOpen(false)
    setErrors({})
    setFormError(null)
    setForm({ name: "", code: "", city: "" })
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (inFlight.current) return
    const errs = validateBranch(form)
    setErrors(errs)
    setFormError(null)
    if (Object.keys(errs).length > 0) return
    const clean = { name: form.name.trim(), code: form.code.trim().toUpperCase(), city: form.city.trim() }
    inFlight.current = true
    setPending(true)
    try {
      await onCreate(clean)
      setSuccess(`Branch "${clean.name}" was created.`)
      close()
    } catch (err) {
      if (err instanceof ApiError && err.hasFieldErrors) {
        setErrors({ name: err.field("name"), code: err.field("code"), city: err.field("city") })
      } else if (err instanceof ApiError && err.status === 409) {
        // Duplicate: the title says which field collided.
        setErrors(/code/i.test(err.message) ? { code: err.message } : { name: err.message })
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
          <h3 className="font-semibold">Branches</h3>
          <p className="text-sm text-muted-foreground">{branches.length} branches configured.</p>
        </div>
        {!open && (
          <Button size="lg" onClick={() => { setSuccess(null); setOpen(true) }}>
            <Plus /> Create Branch
          </Button>
        )}
      </div>

      {success && <div className="px-5"><SuccessBanner message={success} onClose={() => setSuccess(null)} /></div>}

      {open && (
        <form onSubmit={submit} noValidate className="border-y bg-muted/30 px-5 py-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Branch name" htmlFor="br-name" error={errors.name}>
              <input id="br-name" className={inputCls} value={form.name} onChange={set("name")} aria-invalid={!!errors.name} placeholder="e.g. East Branch" />
            </Field>
            <Field label="Branch code" htmlFor="br-code" error={errors.code} hint="Short unique code, e.g. EAST">
              <input id="br-code" className={inputCls} value={form.code} onChange={set("code")} aria-invalid={!!errors.code} placeholder="EAST" />
            </Field>
            <Field label="City / location" htmlFor="br-city" error={errors.city}>
              <input id="br-city" className={inputCls} value={form.city} onChange={set("city")} aria-invalid={!!errors.city} placeholder="e.g. Sylhet" />
            </Field>
          </div>
          <div className="mt-4"><InlineError message={formError} /></div>
          <div className="mt-4 flex gap-2">
            <Button type="submit" size="lg" disabled={pending}>{pending ? "Saving…" : "Save Branch"}</Button>
            <Button type="button" variant="outline" size="lg" onClick={close} disabled={pending}><X /> Cancel</Button>
          </div>
        </form>
      )}

      {branches.length === 0 ? (
        <div className="border-t p-4">
          <EmptyState icon={Building2} title="No branches yet" description="Create your first branch to get started." />
        </div>
      ) : (
        <div className="stack-narrow overflow-x-auto">
          <table role="table" className="w-full min-w-[520px] text-sm">
            <thead role="rowgroup">
              <tr role="row" className="border-b bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th role="columnheader" className="px-5 py-2.5 font-medium">Branch</th>
                <th role="columnheader" className="px-3 py-2.5 font-medium">Code</th>
                <th role="columnheader" className="px-5 py-2.5 font-medium">City / Location</th>
              </tr>
            </thead>
            <tbody role="rowgroup" className="divide-y">
              {branches.map((b) => (
                <tr role="row" key={b.id}>
                  <td role="cell" data-label="Branch" className="px-5 py-3 font-medium">{b.name}</td>
                  <td role="cell" data-label="Code" className="px-3 py-3"><span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{b.code}</span></td>
                  <td role="cell" data-label="City / Location" className="px-5 py-3 text-muted-foreground">{b.city}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
