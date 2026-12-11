import { useRef, useState } from "react"
import { Dialog } from "@base-ui/react/dialog"
import { Coins } from "lucide-react"
import { errorMessage } from "@/api/client"
import type { Program } from "@/api/types"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/EmptyState"
import { InlineError } from "@/components/StatusViews"
import { formatBDT } from "@/features/students/format"
import { Field, SuccessBanner, inputCls } from "./ui"
import { validateFee } from "./validation"

export function FeeSection({ programs, onUpdate }: {
  programs: Program[]
  onUpdate: (courseId: number, fee: number) => Promise<void>
}) {
  const [programId, setProgramId] = useState("")
  const [courseId, setCourseId] = useState("")
  const [feeText, setFeeText] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [success, setSuccess] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const inFlight = useRef(false)

  const program = programs.find((p) => String(p.id) === programId)
  const course = program?.courses.find((c) => String(c.id) === courseId)

  const pickProgram = (id: string) => {
    setProgramId(id); setCourseId(""); setFeeText(""); setError(null); setSaveError(null); setSuccess(null)
  }
  const pickCourse = (id: string) => {
    setCourseId(id); setFeeText(""); setError(null); setSaveError(null); setSuccess(null)
  }

  const review = (e: React.FormEvent) => {
    e.preventDefault()
    if (!course) return
    const err = validateFee(feeText)
    if (err) return setError(err)
    if (Number(feeText) === course.currentFee) return setError("New fee is the same as the current fee.")
    setError(null)
    setConfirming(true)
  }

  const confirm = async () => {
    if (!program || !course || inFlight.current) return
    const next = Number(feeText)
    inFlight.current = true
    setPending(true)
    setSaveError(null)
    try {
      await onUpdate(course.id, next)
      setSuccess(`${course.name} (${program.name}) fee updated from ${formatBDT(course.currentFee)} to ${formatBDT(next)}.`)
      setConfirming(false)
      setFeeText("")
    } catch (err) {
      setSaveError(errorMessage(err))
    } finally {
      inFlight.current = false
      setPending(false)
    }
  }

  return (
    <section className="rounded-xl border bg-card shadow-sm">
      <div className="px-5 py-4">
        <h3 className="font-semibold">Course Fees</h3>
        <p className="text-sm text-muted-foreground">
          Updating a fee changes the current course fee only. Students already admitted keep the fee, discount, payable and due they were admitted with.
        </p>
      </div>
      <div className="border-t p-5">
        {success && <SuccessBanner message={success} onClose={() => setSuccess(null)} />}
        {programs.length === 0 ? (
          <EmptyState icon={Coins} title="No programs available" description="Create a program first to manage its course fees." />
        ) : (
          <form onSubmit={review} noValidate className="grid max-w-3xl gap-4 sm:grid-cols-2">
            <Field label="Program" htmlFor="fee-program">
              <select id="fee-program" className={inputCls} value={programId} onChange={(e) => pickProgram(e.target.value)}>
                <option value="">Select a program</option>
                {programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
            <Field label="Course" htmlFor="fee-course">
              <select id="fee-course" className={inputCls} value={courseId} disabled={!program} onChange={(e) => pickCourse(e.target.value)}>
                <option value="">{program ? "Select a course" : "Select a program first"}</option>
                {program?.courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>

            {course && (
              <>
                <div className="rounded-lg border bg-muted/40 px-4 py-3">
                  <p className="text-xs text-muted-foreground">Current fee</p>
                  <p className="text-2xl font-semibold tabular-nums">{formatBDT(course.currentFee)}</p>
                </div>
                <Field label="New fee (৳)" htmlFor="fee-new" error={error ?? undefined} hint="Whole taka, 0 or more.">
                  <input id="fee-new" inputMode="numeric" className={inputCls} value={feeText} onChange={(e) => { setFeeText(e.target.value); setError(null) }} aria-invalid={!!error} placeholder="e.g. 7500" />
                </Field>
                <div className="sm:col-span-2">
                  <Button type="submit" size="lg">Update Fee</Button>
                </div>
              </>
            )}
          </form>
        )}
      </div>

      <Dialog.Root open={confirming} onOpenChange={(o) => { if (!pending) setConfirming(o) }}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40" />
          <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-card p-5 shadow-lg outline-none">
            <Dialog.Title className="text-base font-semibold">Confirm fee change</Dialog.Title>
            <Dialog.Description className="mt-1 text-sm text-muted-foreground">
              {course?.name} ({program?.name})
            </Dialog.Description>
            <div className="mt-4 flex items-center justify-between rounded-lg border bg-muted/40 px-4 py-3 text-sm">
              <span className="tabular-nums text-muted-foreground line-through">{course && formatBDT(course.currentFee)}</span>
              <span>→</span>
              <span className="text-lg font-semibold tabular-nums">{feeText && formatBDT(Number(feeText))}</span>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              This applies to new admissions only. Existing students' fee snapshots are not changed.
            </p>
            <div className="mt-4"><InlineError message={saveError} /></div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" size="lg" disabled={pending} onClick={() => setConfirming(false)}>Cancel</Button>
              <Button size="lg" disabled={pending} onClick={confirm}>{pending ? "Saving…" : "Confirm & Save"}</Button>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  )
}
