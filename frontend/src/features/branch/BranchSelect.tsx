import { Building2 } from "lucide-react"
import { useBranch } from "./branchContext"

export function BranchSelect() {
  const { branches, selected, select, loading, error } = useBranch()
  const disabled = loading || branches.length === 0

  return (
    <label className="ml-auto flex items-center gap-2 text-sm">
      <Building2 className="hidden size-4 shrink-0 text-muted-foreground sm:block" aria-hidden />
      <span className="sr-only">Cashier branch</span>
      <select
        aria-label="Cashier branch"
        title={error ?? undefined}
        disabled={disabled}
        value={selected?.id ?? ""}
        onChange={(e) => select(e.target.value ? Number(e.target.value) : null)}
        className="h-9 max-w-36 rounded-lg border bg-background px-2.5 text-sm font-medium outline-none transition-colors hover:bg-muted focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60 sm:max-w-60"
      >
        <option value="">
          {loading ? "Loading branches…" : error ? "Branches unavailable" : branches.length === 0 ? "No branches yet" : "Select branch…"}
        </option>
        {branches.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>
    </label>
  )
}
