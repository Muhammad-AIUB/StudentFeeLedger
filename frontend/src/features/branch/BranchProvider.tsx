import { useCallback, useEffect, useMemo, useState } from "react"
import { listBranches } from "@/api/endpoints"
import { useApi } from "@/api/useApi"
import { BranchContext, type BranchContextValue } from "./branchContext"

const STORAGE_KEY = "feeledger.selectedBranchId"

function readStored(): number | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    const n = raw === null ? NaN : Number(raw)
    return Number.isInteger(n) ? n : null
  } catch {
    return null
  }
}

export function BranchProvider({ children }: { children: React.ReactNode }) {
  const { data, error, loading, reload } = useApi((signal) => listBranches(signal), [])
  const [selectedId, setSelectedId] = useState<number | null>(readStored)

  // Pages outside BranchRequired have no retry button for the branch list, so after an outage the
  // top-bar menu would stay on "Branches unavailable" until a full refresh. Keep retrying quietly.
  const failed = error !== undefined && data === undefined
  useEffect(() => {
    if (!failed) return
    const timer = window.setTimeout(reload, 5000)
    return () => window.clearTimeout(timer)
  }, [failed, reload])

  const select = useCallback((id: number | null) => {
    setSelectedId(id)
    try {
      if (id === null) window.localStorage.removeItem(STORAGE_KEY)
      else window.localStorage.setItem(STORAGE_KEY, String(id))
    } catch {
      /* storage unavailable: the selection just lasts for this session */
    }
  }, [])

  const value = useMemo<BranchContextValue>(() => {
    const branches = data ?? []
    // A stored id that no longer exists is ignored, not replaced by a guess.
    const selected = branches.find((b) => b.id === selectedId) ?? null
    return { branches, loading, error: error?.message ?? null, selected, select, reload }
  }, [data, loading, error, selectedId, select, reload])

  return <BranchContext.Provider value={value}>{children}</BranchContext.Provider>
}
