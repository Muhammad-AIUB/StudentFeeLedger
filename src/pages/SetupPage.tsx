import { useState } from "react"
import { BookOpen, Building2, Coins, type LucideIcon } from "lucide-react"
import { PageHeader } from "@/components/PageHeader"
import { BranchSection } from "@/features/setup/BranchSection"
import { FeeSection } from "@/features/setup/FeeSection"
import { ProgramSection } from "@/features/setup/ProgramSection"
import { initialBranches, initialPrograms, type SetupBranch } from "@/features/setup/mockData"
import type { AdmissionProgram } from "@/features/admission/mockData"
import { cn } from "@/lib/utils"

type Tab = "branches" | "programs" | "fees"
const tabs: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: "branches", label: "Branches", icon: Building2 },
  { id: "programs", label: "Programs & Courses", icon: BookOpen },
  { id: "fees", label: "Course Fees", icon: Coins },
]

let idSeq = 0
const newId = (prefix: string) => `${prefix}-new-${++idSeq}`

// Local state only: nothing is persisted and no student data is touched.
export default function SetupPage() {
  const [tab, setTab] = useState<Tab>("branches")
  const [branches, setBranches] = useState<SetupBranch[]>(initialBranches)
  const [programs, setPrograms] = useState<AdmissionProgram[]>(initialPrograms)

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

      {tab === "branches" && (
        <BranchSection branches={branches} onCreate={(b) => setBranches((bs) => [...bs, { ...b, id: newId("br") }])} />
      )}
      {tab === "programs" && (
        <ProgramSection
          programs={programs}
          onCreate={(name, courses) =>
            setPrograms((ps) => [
              ...ps,
              { id: newId("pg"), name, courses: courses.map((c) => ({ ...c, id: newId("c") })) },
            ])
          }
        />
      )}
      {tab === "fees" && (
        <FeeSection
          programs={programs}
          onUpdate={(pid, cid, fee) =>
            setPrograms((ps) =>
              ps.map((p) =>
                p.id !== pid ? p : { ...p, courses: p.courses.map((c) => (c.id === cid ? { ...c, fee } : c)) },
              ),
            )
          }
        />
      )}
    </>
  )
}
