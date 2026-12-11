import { useState } from "react"
import { BookOpen, Building2, Coins, type LucideIcon } from "lucide-react"
import { PageHeader } from "@/components/PageHeader"
import { createBranch, createProgram, listPrograms, updateCourseFee } from "@/api/endpoints"
import { useApi } from "@/api/useApi"
import { ErrorView, LoadingView } from "@/components/StatusViews"
import { useBranch } from "@/features/branch/branchContext"
import { BranchSection } from "@/features/setup/BranchSection"
import { FeeSection } from "@/features/setup/FeeSection"
import { ProgramSection } from "@/features/setup/ProgramSection"
import { cn } from "@/lib/utils"

type Tab = "branches" | "programs" | "fees"
const tabs: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: "branches", label: "Branches", icon: Building2 },
  { id: "programs", label: "Programs & Courses", icon: BookOpen },
  { id: "fees", label: "Course Fees", icon: Coins },
]

export default function SetupPage() {
  const [tab, setTab] = useState<Tab>("branches")
  const branchCtx = useBranch()
  const programs = useApi((signal) => listPrograms(signal), [])

  return (
    <>
      <PageHeader title="Setup" description="Manage branches, programs, courses and course fees." />

      <div role="tablist" aria-label="Setup sections" className="mb-5 flex gap-1 overflow-x-auto rounded-xl border bg-card p-1 shadow-xs">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              "flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              tab === id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className="size-4" /> {label}
          </button>
        ))}
      </div>

      {tab === "branches" &&
        (branchCtx.loading && branchCtx.branches.length === 0 ? (
          <LoadingView label="Loading branches…" />
        ) : branchCtx.error && branchCtx.branches.length === 0 ? (
          <ErrorView title="Could not load branches" message={branchCtx.error} onRetry={branchCtx.reload} />
        ) : (
          <BranchSection
            branches={branchCtx.branches}
            onCreate={async (b) => {
              await createBranch(b)
              branchCtx.reload() // refreshes the top-bar branch selector too
            }}
          />
        ))}

      {tab !== "branches" &&
        (programs.loading && !programs.data ? (
          <LoadingView label="Loading programs…" />
        ) : programs.error && !programs.data ? (
          <ErrorView title="Could not load programs" message={programs.error.message} onRetry={programs.reload} />
        ) : tab === "programs" ? (
          <ProgramSection
            programs={programs.data ?? []}
            onCreate={async (req) => {
              await createProgram(req)
              programs.reload()
            }}
          />
        ) : (
          <FeeSection
            programs={programs.data ?? []}
            onUpdate={async (courseId, fee) => {
              await updateCourseFee(courseId, fee)
              programs.reload()
            }}
          />
        ))}
    </>
  )
}
