import { CheckCircle2, X } from "lucide-react"

export const inputCls =
  "h-9 w-full rounded-lg border bg-background px-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20"

export function Field({ label, error, hint, htmlFor, children }: {
  label: string; error?: string; hint?: string; htmlFor: string; children: React.ReactNode
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium">{label}</label>
      {children}
      {error ? (
        <p role="alert" className="mt-1.5 text-xs text-destructive">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  )
}

export function SuccessBanner({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div role="status" className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-600/20 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
      <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
      <p className="flex-1">{message}</p>
      <button type="button" onClick={onClose} aria-label="Dismiss" className="text-emerald-700 hover:text-emerald-900">
        <X className="size-4" />
      </button>
    </div>
  )
}
