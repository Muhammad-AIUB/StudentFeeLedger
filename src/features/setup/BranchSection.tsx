import { useState } from "react"
import { Building2, Plus, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/EmptyState"
import { Field, SuccessBanner, inputCls } from "./ui"
import { validateBranch, type BranchErrors } from "./validation"
import type { SetupBranch } from "./mockData"

export function BranchSection({ branches, onCreate }: {
  branches: SetupBranch[]
  onCreate: (b: Omit<SetupBranch, "id">) => void
}) {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ name: "", code: "", city: "" })
  const [errors, setErrors] = useState<BranchErrors>({})
  const [success, setSuccess] = useState<string | null>(null)

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const close = () => {
    setOpen(false)
    setErrors({})
    setForm({ name: "", code: "", city: "" })
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const errs = validateBranch(form, branches)
    setErrors(errs)
    if (Object.keys(errs).length > 0) return
    const clean = { name: form.name.trim(), code: form.code.trim().toUpperCase(), city: form.city.trim() }
    onCreate(clean)
    setSuccess(`Branch "${clean.name}" was created.`)
    close()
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
          <div className="mt-4 flex gap-2">
            <Button type="submit" size="lg">Save Branch</Button>
            <Button type="button" variant="outline" size="lg" onClick={close}><X /> Cancel</Button>
          </div>
        </form>
      )}

      {branches.length === 0 ? (
        <div className="border-t p-4">
          <EmptyState icon={Building2} title="No branches yet" description="Create your first branch to get started." />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="border-b bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-5 py-2.5 font-medium">Branch</th>
                <th className="px-3 py-2.5 font-medium">Code</th>
                <th className="px-5 py-2.5 font-medium">City / Location</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {branches.map((b) => (
                <tr key={b.id}>
                  <td className="px-5 py-3 font-medium">{b.name}</td>
                  <td className="px-3 py-3"><span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{b.code}</span></td>
                  <td className="px-5 py-3 text-muted-foreground">{b.city}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
