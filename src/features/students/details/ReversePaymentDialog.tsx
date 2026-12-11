import { useRef, useState } from "react"
import { Dialog } from "@base-ui/react/dialog"
import { Button } from "@/components/ui/button"
import { formatBDT } from "../format"
import { validateReason, type Payment } from "../ledger"
import { DemoNote, DialogShell, FieldError, inputCls } from "./dialogParts"

interface Props {
  payment: Payment | null
  onClose: () => void
  onConfirm: (paymentId: string, reason: string) => void
}

export function ReversePaymentDialog({ payment, onClose, onConfirm }: Props) {
  return (
    <DialogShell
      open={payment !== null}
      onOpenChange={(o) => !o && onClose()}
      title="Reverse payment"
      description="The payment stays in the ledger, marked as reversed. It will no longer count toward Total Paid."
    >
      {payment && <Form key={payment.id} payment={payment} onConfirm={onConfirm} />}
    </DialogShell>
  )
}

function Form({ payment, onConfirm }: { payment: Payment; onConfirm: Props["onConfirm"] }) {
  const [reason, setReason] = useState("")
  const [touched, setTouched] = useState(false)
  const submitted = useRef(false)
  const error = validateReason(reason)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (submitted.current) return
    setTouched(true)
    if (error) return
    submitted.current = true
    onConfirm(payment.id, reason.trim())
  }

  return (
    <form onSubmit={submit} noValidate className="mt-5 space-y-4">
      <dl className="divide-y rounded-lg border bg-muted/50 text-sm">
        <div className="flex justify-between px-3 py-2.5">
          <dt className="text-muted-foreground">Receipt number</dt>
          <dd className="font-mono text-xs leading-5">{payment.receiptNo}</dd>
        </div>
        <div className="flex justify-between px-3 py-2.5">
          <dt className="text-muted-foreground">Payment amount</dt>
          <dd className="font-semibold tabular-nums">{formatBDT(payment.amount)}</dd>
        </div>
      </dl>
      <div>
        <label htmlFor="rev-reason" className="mb-1.5 block text-sm font-medium">
          Reversal Reason <span className="text-destructive">*</span>
        </label>
        <textarea
          id="rev-reason"
          autoFocus
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Wrong amount entered"
          aria-invalid={touched && !!error}
          aria-describedby="rev-reason-err"
          className={`${inputCls} h-auto resize-none py-2`}
        />
        <FieldError id="rev-reason-err" message={touched ? error : null} />
      </div>
      <DemoNote />
      <div className="flex justify-end gap-2 pt-1">
        <Dialog.Close render={<Button type="button" variant="outline" size="lg" />}>Cancel</Dialog.Close>
        <Button type="submit" size="lg" variant="destructive">Confirm Reversal</Button>
      </div>
    </form>
  )
}
