import { useRef, useState } from "react"
import { Dialog } from "@base-ui/react/dialog"
import { Button } from "@/components/ui/button"
import { formatBDT } from "../format"
import { validateAmount, validateReceivedAt } from "../ledger"
import { DemoNote, DialogShell, FieldError, inputCls } from "./dialogParts"

interface Props {
  open: boolean
  onOpenChange: (o: boolean) => void
  due: number
  onConfirm: (amount: number, receivedAtIso: string | null) => void
}

/** `datetime-local` value for "now" in the user's local time. */
const localNow = () => {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}

export function ReceivePaymentDialog({ open, onOpenChange, due, onConfirm }: Props) {
  return (
    <DialogShell
      open={open}
      onOpenChange={onOpenChange}
      title="Receive payment"
      description="Record a payment received from this student."
    >
      {/* Form is mounted only while open, so its state resets on every open. */}
      {open && <Form due={due} onCancel={() => onOpenChange(false)} onConfirm={onConfirm} />}
    </DialogShell>
  )
}

function Form({ due, onCancel, onConfirm }: Omit<Props, "open" | "onOpenChange"> & { onCancel: () => void }) {
  const [amount, setAmount] = useState("")
  const [receivedAt, setReceivedAt] = useState("")
  const [touched, setTouched] = useState(false)
  const submitted = useRef(false)

  const amountError = validateAmount(amount, due)
  const dateError = validateReceivedAt(receivedAt)
  const showErrors = touched

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (submitted.current) return // guards against rapid double submission
    setTouched(true)
    if (amountError || dateError) return
    submitted.current = true
    onConfirm(Number(amount), receivedAt ? new Date(receivedAt).toISOString() : null)
  }

  return (
    <form onSubmit={submit} noValidate className="mt-5 space-y-4">
      <div className="flex items-center justify-between rounded-lg border bg-muted/50 px-3 py-2.5">
        <span className="text-sm text-muted-foreground">Current outstanding due</span>
        <span className="font-semibold tabular-nums text-rose-700">{formatBDT(due)}</span>
      </div>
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
          onChange={(e) => setAmount(e.target.value)}
          placeholder="e.g. 5000"
          aria-invalid={showErrors && !!amountError}
          aria-describedby="pay-amount-err"
          className={inputCls}
        />
        <FieldError id="pay-amount-err" message={showErrors ? amountError : null} />
      </div>
      <div>
        <label htmlFor="pay-date" className="mb-1.5 block text-sm font-medium">
          Received At <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <input
          id="pay-date"
          type="datetime-local"
          value={receivedAt}
          max={localNow()}
          onChange={(e) => setReceivedAt(e.target.value)}
          aria-invalid={showErrors && !!dateError}
          aria-describedby="pay-date-err"
          className={inputCls}
        />
        <FieldError id="pay-date-err" message={showErrors ? dateError : null} />
        {!receivedAt && <p className="mt-1.5 text-xs text-muted-foreground">Defaults to the current date and time.</p>}
      </div>
      <DemoNote />
      <div className="flex justify-end gap-2 pt-1">
        <Dialog.Close render={<Button type="button" variant="outline" size="lg" onClick={onCancel} />}>Cancel</Dialog.Close>
        <Button type="submit" size="lg">Confirm Payment</Button>
      </div>
    </form>
  )
}
