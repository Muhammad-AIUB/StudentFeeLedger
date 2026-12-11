import { useRef, useState } from "react"
import { Dialog } from "@base-ui/react/dialog"
import { ApiError, errorMessage } from "@/api/client"
import type { StudentPayment } from "@/api/types"
import { Button } from "@/components/ui/button"
import { InlineError } from "@/components/StatusViews"
import { formatBDT } from "../format"
import { validateReason } from "../ledger"
import { DialogShell, FieldError, inputCls } from "./dialogParts"

interface Props {
  payment: StudentPayment | null
  onClose: () => void
  /** Rejects with ApiError on failure. */
  onConfirm: (paymentId: number, reason: string) => Promise<void>
}

export function ReversePaymentDialog({ payment, onClose, onConfirm }: Props) {
  const [pending, setPending] = useState(false)
  return (
    <DialogShell
      open={payment !== null}
      onOpenChange={(o) => { if (!o && !pending) onClose() }}
      title="Reverse payment"
      description="The payment stays in the ledger, marked as reversed. It will no longer count toward Total Paid."
    >
      {payment && <Form key={payment.id} payment={payment} pending={pending} setPending={setPending} onCancel={onClose} onConfirm={onConfirm} />}
    </DialogShell>
  )
}

function Form({ payment, pending, setPending, onCancel, onConfirm }: {
  payment: StudentPayment
  pending: boolean
  setPending: (p: boolean) => void
  onCancel: () => void
  onConfirm: Props["onConfirm"]
}) {
  const [reason, setReason] = useState("")
  const [touched, setTouched] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [reasonServerError, setReasonServerError] = useState<string | null>(null)
  const inFlight = useRef(false)
  const error = validateReason(reason)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (inFlight.current) return
    setTouched(true)
    setServerError(null)
    setReasonServerError(null)
    if (error) return
    inFlight.current = true
    setPending(true)
    try {
      await onConfirm(payment.id, reason.trim())
    } catch (err) {
      if (err instanceof ApiError && err.field("reason")) setReasonServerError(err.field("reason") ?? null)
      else setServerError(errorMessage(err))
    } finally {
      inFlight.current = false
      setPending(false)
    }
  }

  const reasonMsg = (touched ? error : null) ?? reasonServerError

  return (
    <form onSubmit={submit} noValidate className="mt-5 space-y-4">
      <dl className="divide-y rounded-lg border bg-muted/50 text-sm">
        <div className="flex justify-between px-3 py-2.5">
          <dt className="text-muted-foreground">Receipt number</dt>
          <dd className="font-mono text-xs leading-5">{payment.receiptNumber}</dd>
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
          onChange={(e) => { setReason(e.target.value); setReasonServerError(null) }}
          placeholder="e.g. Wrong amount entered"
          aria-invalid={!!reasonMsg}
          aria-describedby="rev-reason-err"
          className={`${inputCls} h-auto resize-none py-2`}
        />
        <FieldError id="rev-reason-err" message={reasonMsg} />
      </div>
      <InlineError message={serverError} />
      <div className="flex justify-end gap-2 pt-1">
        <Dialog.Close render={<Button type="button" variant="outline" size="lg" disabled={pending} onClick={onCancel} />}>Cancel</Dialog.Close>
        <Button type="submit" size="lg" variant="destructive" disabled={pending}>{pending ? "Reversing…" : "Confirm Reversal"}</Button>
      </div>
    </form>
  )
}
