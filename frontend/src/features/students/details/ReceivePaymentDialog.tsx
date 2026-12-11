import { useRef, useState } from "react"
import { Dialog } from "@base-ui/react/dialog"
import { ApiError, errorMessage } from "@/api/client"
import { Button } from "@/components/ui/button"
import { InlineError } from "@/components/StatusViews"
import { dhakaNowInput, formatBDT } from "../format"
import { validateAmount, validateReceivedAt } from "../ledger"
import { DialogShell, FieldError, inputCls } from "./dialogParts"

interface Props {
  open: boolean
  onOpenChange: (o: boolean) => void
  /** The student's due as last reported by the backend. Informational: the backend re-checks it. */
  due: number
  /** The cashier branch the payment will be recorded against. */
  branchName: string
  /** `receivedAt` is an Asia/Dhaka `datetime-local` string, or null for "now". Rejects with ApiError on failure. */
  onConfirm: (amount: number, receivedAtDhaka: string | null) => Promise<void>
}

export function ReceivePaymentDialog({ open, onOpenChange, due, branchName, onConfirm }: Props) {
  const [pending, setPending] = useState(false)
  return (
    <DialogShell
      open={open}
      onOpenChange={(o) => { if (!pending) onOpenChange(o) }}
      title="Receive payment"
      description="Record a payment received from this student."
    >
      {/* Form is mounted only while open, so its state resets on every open. */}
      {open && (
        <Form due={due} branchName={branchName} pending={pending} setPending={setPending} onCancel={() => onOpenChange(false)} onConfirm={onConfirm} />
      )}
    </DialogShell>
  )
}

function Form({ due, branchName, pending, setPending, onCancel, onConfirm }: Pick<Props, "due" | "branchName" | "onConfirm"> & {
  pending: boolean
  setPending: (p: boolean) => void
  onCancel: () => void
}) {
  const [amount, setAmount] = useState("")
  const [receivedAt, setReceivedAt] = useState("")
  const [touched, setTouched] = useState(false)
  const [serverErrors, setServerErrors] = useState<{ amount?: string; receivedAt?: string; general?: string }>({})
  const inFlight = useRef(false)

  const amountError = validateAmount(amount)
  const dateError = validateReceivedAt(receivedAt)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (inFlight.current) return // guards against rapid double submission
    setTouched(true)
    setServerErrors({})
    if (amountError || dateError) return
    inFlight.current = true
    setPending(true)
    try {
      await onConfirm(Number(amount), receivedAt || null)
    } catch (err) {
      if (err instanceof ApiError && (err.field("amount") || err.field("receivedAt"))) {
        setServerErrors({ amount: err.field("amount"), receivedAt: err.field("receivedAt") })
      } else {
        setServerErrors({ general: errorMessage(err) })
      }
    } finally {
      inFlight.current = false
      setPending(false)
    }
  }

  const amountMsg = (touched ? amountError : null) ?? serverErrors.amount ?? null
  const dateMsg = (touched ? dateError : null) ?? serverErrors.receivedAt ?? null

  return (
    <form onSubmit={submit} noValidate className="mt-5 space-y-4">
      <dl className="divide-y rounded-lg border bg-muted/50 text-sm">
        <div className="flex items-center justify-between px-3 py-2.5">
          <dt className="text-muted-foreground">Current outstanding due</dt>
          <dd className="font-semibold tabular-nums text-rose-700">{formatBDT(due)}</dd>
        </div>
        <div className="flex items-center justify-between px-3 py-2.5">
          <dt className="text-muted-foreground">Received at branch</dt>
          <dd className="font-medium">{branchName}</dd>
        </div>
      </dl>
      <div>
        <label htmlFor="pay-amount" className="mb-1.5 block text-sm font-medium">
          Payment Amount (৳) <span className="text-destructive">*</span>
        </label>
        <input
          id="pay-amount"
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          value={amount}
          onChange={(e) => { setAmount(e.target.value); setServerErrors({}) }}
          placeholder="e.g. 5000"
          aria-invalid={!!amountMsg}
          aria-describedby="pay-amount-err"
          className={inputCls}
        />
        <FieldError id="pay-amount-err" message={amountMsg} />
      </div>
      <div>
        <label htmlFor="pay-date" className="mb-1.5 block text-sm font-medium">
          Received At <span className="font-normal text-muted-foreground">(optional, Bangladesh time)</span>
        </label>
        <input
          id="pay-date"
          type="datetime-local"
          value={receivedAt}
          max={dhakaNowInput()}
          onChange={(e) => { setReceivedAt(e.target.value); setServerErrors({}) }}
          aria-invalid={!!dateMsg}
          aria-describedby="pay-date-err"
          className={inputCls}
        />
        <FieldError id="pay-date-err" message={dateMsg} />
        {!receivedAt && <p className="mt-1.5 text-xs text-muted-foreground">Defaults to the current date and time.</p>}
      </div>
      <InlineError message={serverErrors.general ?? null} />
      <div className="flex justify-end gap-2 pt-1">
        <Dialog.Close render={<Button type="button" variant="outline" size="lg" disabled={pending} onClick={onCancel} />}>Cancel</Dialog.Close>
        <Button type="submit" size="lg" disabled={pending}>{pending ? "Recording…" : "Confirm Payment"}</Button>
      </div>
    </form>
  )
}
