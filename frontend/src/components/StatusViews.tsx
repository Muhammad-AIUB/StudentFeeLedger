import { AlertTriangle, Building2, Loader2 } from "lucide-react"
import { Link } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { buttonVariants } from "@/components/ui/button-variants"
import { EmptyState } from "@/components/EmptyState"
import { useBranch } from "@/features/branch/branchContext"

export function LoadingView({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 rounded-xl border bg-card px-6 py-16 text-sm text-muted-foreground shadow-xs">
      <Loader2 className="size-4 animate-spin" /> {label}
    </div>
  )
}

export function ErrorView({ message, onRetry, title = "Could not load data" }: { message: string; onRetry?: () => void; title?: string }) {
  return (
    <div role="alert" className="flex flex-col items-center rounded-xl border border-destructive/30 bg-card px-6 py-12 text-center shadow-xs">
      <div className="mb-4 flex size-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle className="size-5" />
      </div>
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{message}</p>
      {onRetry && (
        <Button variant="outline" size="lg" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

/** Inline error for a failed mutation, shown next to the action that failed. */
export function InlineError({ message }: { message: string | null }) {
  return message ? (
    <p role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
      {message}
    </p>
  ) : null
}

/**
 * Wraps a branch-dependent screen. Renders children only once a real branch is selected;
 * otherwise explains what to do (set up a branch, or pick one) instead of guessing.
 */
export function BranchRequired({ children }: { children: (branch: { id: number; name: string }) => React.ReactNode }) {
  const { branches, selected, loading, error, reload } = useBranch()
  if (loading && branches.length === 0) return <LoadingView label="Loading branches…" />
  if (error && branches.length === 0) return <ErrorView title="Could not load branches" message={error} onRetry={reload} />
  if (branches.length === 0) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <EmptyState icon={Building2} title="No branches set up yet" description="Create your first branch in Setup. Cashier branches are needed for payments and collection reports." />
        <div className="mt-4 text-center">
          <Link to="/setup" className={buttonVariants({})}>Go to Setup</Link>
        </div>
      </div>
    )
  }
  if (!selected) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <EmptyState icon={Building2} title="Select your branch" description="Choose the cashier branch you are working at from the branch menu in the top bar to continue." />
      </div>
    )
  }
  return <>{children(selected)}</>
}
