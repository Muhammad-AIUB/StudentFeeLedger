import { createContext, useContext } from "react"
import type { Branch } from "@/api/types"

export interface BranchContextValue {
  branches: Branch[]
  loading: boolean
  error: string | null
  /** The cashier's currently selected branch, or null until one is chosen. Never guessed. */
  selected: Branch | null
  select: (id: number | null) => void
  /** Refetch the branch list (call after creating a branch). */
  reload: () => void
}

export const BranchContext = createContext<BranchContextValue | null>(null)

export function useBranch(): BranchContextValue {
  const ctx = useContext(BranchContext)
  if (!ctx) throw new Error("useBranch must be used inside <BranchProvider>")
  return ctx
}
