import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { ChevronLeft, ChevronRight, Info, Plus, Search, SearchX, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/EmptyState"
import { formatBDT } from "@/features/students/format"
import {
  branches,
  mockStudents,
  programs,
  type Student,
  type StudentPaymentStatus,
} from "@/features/students/mockData"

const PAGE_SIZE = 10

const statusStyle: Record<StudentPaymentStatus, { label: string; cls: string }> = {
  paid: { label: "Paid", cls: "bg-emerald-50 text-emerald-700 ring-emerald-600/20" },
  partial: { label: "Partial", cls: "bg-amber-50 text-amber-700 ring-amber-600/20" },
  due: { label: "Due", cls: "bg-rose-50 text-rose-700 ring-rose-600/20" },
}

const selectCls =
  "h-9 rounded-lg border bg-background px-2.5 text-sm outline-none transition-colors hover:bg-muted focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"

export default function StudentsPage() {
  const [query, setQuery] = useState("")
  const [program, setProgram] = useState("")
  const [branch, setBranch] = useState("")
  const [status, setStatus] = useState("")
  const [page, setPage] = useState(1)
  // No student-details route exists yet, so show a clear placeholder notice.
  const [notice, setNotice] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return mockStudents.filter(
      (s) =>
        (!q || s.name.toLowerCase().includes(q) || s.mobile.includes(q.replace(/[\s-]/g, ""))) &&
        (!program || s.program === program) &&
        (!branch || s.branch === branch) &&
        (!status || s.status === status),
    )
  }, [query, program, branch, status])

  const hasFilters = Boolean(query || program || branch || status)
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, pageCount)
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  const update = (fn: () => void) => {
    fn()
    setPage(1)
  }
  const clear = () => update(() => { setQuery(""); setProgram(""); setBranch(""); setStatus("") })
  const openStudent = (s: Student) => setNotice(`Student details for ${s.name} (${s.id}) are not available yet.`)

  return (
    <>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-semibold tracking-tight">Students</h2>
            <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">
              {mockStudents.length} total
            </span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage student records, fee status and outstanding balances.
          </p>
        </div>
        <Button size="lg" render={<Link to="/students/new" />} nativeButton={false}>
          <Plus /> New Admission
        </Button>
      </div>

      {notice && (
        <div role="status" className="mb-4 flex items-center gap-2 rounded-lg border bg-accent px-3 py-2 text-sm text-accent-foreground">
          <Info className="size-4 shrink-0" />
          <span className="flex-1">{notice}</span>
          <button aria-label="Dismiss" onClick={() => setNotice(null)} className="rounded p-0.5 hover:bg-background/60">
            <X className="size-4" />
          </button>
        </div>
      )}

      <section className="rounded-xl border bg-card shadow-sm">
        <div className="flex flex-wrap items-center gap-2 p-4">
          <div className="relative min-w-56 flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => update(() => setQuery(e.target.value))}
              placeholder="Search by name or mobile number"
              aria-label="Search students"
              className="h-9 w-full rounded-lg border bg-background pl-8 pr-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>
          <select aria-label="Program" className={selectCls} value={program} onChange={(e) => update(() => setProgram(e.target.value))}>
            <option value="">All programs</option>
            {programs.map((p) => <option key={p}>{p}</option>)}
          </select>
          <select aria-label="Branch" className={selectCls} value={branch} onChange={(e) => update(() => setBranch(e.target.value))}>
            <option value="">All branches</option>
            {branches.map((b) => <option key={b}>{b}</option>)}
          </select>
          <select aria-label="Payment status" className={selectCls} value={status} onChange={(e) => update(() => setStatus(e.target.value))}>
            <option value="">All statuses</option>
            <option value="paid">Paid</option>
            <option value="partial">Partial</option>
            <option value="due">Due</option>
          </select>
          <Button variant="ghost" size="lg" onClick={clear} disabled={!hasFilters}>
            <X /> Clear filters
          </Button>
        </div>

        {rows.length === 0 ? (
          <div className="border-t p-4">
            <EmptyState
              icon={SearchX}
              title="No students found"
              description="No records match your search or filters. Try adjusting them or clear all filters."
            />
          </div>
        ) : (
          <div className="overflow-x-auto border-t">
            <table className="w-full min-w-[960px] text-sm">
              <thead>
                <tr className="border-b bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-5 py-2.5 font-medium">Student ID</th>
                  <th className="px-3 py-2.5 font-medium">Student Name</th>
                  <th className="px-3 py-2.5 font-medium">Mobile</th>
                  <th className="px-3 py-2.5 font-medium">Program</th>
                  <th className="px-3 py-2.5 text-right font-medium">Total Payable</th>
                  <th className="px-3 py-2.5 text-right font-medium">Total Paid</th>
                  <th className="px-3 py-2.5 text-right font-medium">Outstanding Due</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-5 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((s) => (
                  <tr key={s.id} className="transition-colors hover:bg-muted/40">
                    <td className="px-5 py-3 font-mono text-xs text-muted-foreground">{s.id}</td>
                    <td className="px-3 py-3">
                      <button onClick={() => openStudent(s)} className="text-left font-medium hover:text-primary hover:underline">
                        {s.name}
                      </button>
                      <div className="text-xs text-muted-foreground">{s.branch}</div>
                    </td>
                    <td className="px-3 py-3 tabular-nums text-muted-foreground">{s.mobile}</td>
                    <td className="px-3 py-3 text-muted-foreground">{s.program}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatBDT(s.totalPayable)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatBDT(s.totalPaid)}</td>
                    <td className={`px-3 py-3 text-right font-medium tabular-nums ${s.due > 0 ? "text-rose-700" : "text-muted-foreground"}`}>
                      {formatBDT(s.due)}
                    </td>
                    <td className="px-3 py-3">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${statusStyle[s.status].cls}`}>
                        {statusStyle[s.status].label}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Button variant="outline" size="sm" onClick={() => openStudent(s)}>View</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {filtered.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3 text-sm text-muted-foreground">
            <span>
              Showing {(current - 1) * PAGE_SIZE + 1}–{Math.min(current * PAGE_SIZE, filtered.length)} of {filtered.length} students
            </span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={current === 1} onClick={() => setPage(current - 1)}>
                <ChevronLeft /> Previous
              </Button>
              <span className="tabular-nums">Page {current} of {pageCount}</span>
              <Button variant="outline" size="sm" disabled={current === pageCount} onClick={() => setPage(current + 1)}>
                Next <ChevronRight />
              </Button>
            </div>
          </div>
        )}
      </section>
    </>
  )
}
