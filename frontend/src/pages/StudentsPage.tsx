import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { ChevronLeft, ChevronRight, Plus, Search, SearchX, X } from "lucide-react"
import { listStudents } from "@/api/endpoints"
import { useApi } from "@/api/useApi"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/EmptyState"
import { ErrorView, LoadingView } from "@/components/StatusViews"
import { formatBDT } from "@/features/students/format"
import { paymentStatus, type StudentPaymentStatus } from "@/features/students/ledger"

const PAGE_SIZE = 10

const statusStyle: Record<StudentPaymentStatus, { label: string; cls: string }> = {
  paid: { label: "Paid", cls: "bg-emerald-50 text-emerald-700 ring-emerald-600/20" },
  partial: { label: "Partial", cls: "bg-amber-50 text-amber-700 ring-amber-600/20" },
  due: { label: "Due", cls: "bg-rose-50 text-rose-700 ring-rose-600/20" },
}

const selectCls =
  "h-9 max-w-full rounded-lg border bg-background px-2.5 text-sm outline-none transition-colors hover:bg-muted focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"

export default function StudentsPage() {
  const [query, setQuery] = useState("")
  const [search, setSearch] = useState("") // debounced copy of `query`, sent to the backend as ?search=
  const [program, setProgram] = useState("")
  const [status, setStatus] = useState("")
  const [page, setPage] = useState(1)

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(query.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [query])

  // Search (name or mobile) is done by the backend. Program and status are NOT supported server-side,
  // so they narrow the already-loaded search results in the browser.
  const students = useApi((signal) => listStudents(search, signal), [search])
  const all = useMemo(() => students.data ?? [], [students.data])
  const programs = useMemo(() => [...new Set(all.map((s) => s.programName))].sort(), [all])

  const filtered = useMemo(
    () =>
      all.filter(
        (s) => (!program || s.programName === program) && (!status || paymentStatus(s.totalPaid, s.due) === status),
      ),
    [all, program, status],
  )

  const hasFilters = Boolean(query || program || status)
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, pageCount)
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  const update = (fn: () => void) => {
    fn()
    setPage(1)
  }
  const clear = () => update(() => { setQuery(""); setSearch(""); setProgram(""); setStatus("") })

  return (
    <>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-semibold tracking-tight">Students</h2>
            <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">
              {students.data ? `${all.length} ${search ? "found" : "total"}` : "…"}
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

        <p className="px-4 pb-3 text-xs text-muted-foreground">
          Search runs on the server (name or mobile). Program and payment-status filters narrow the loaded results.
        </p>

        {students.loading && !students.data ? (
          <div className="border-t p-4"><LoadingView label="Loading students…" /></div>
        ) : students.error && !students.data ? (
          <div className="border-t p-4"><ErrorView title="Could not load students" message={students.error.message} onRetry={students.reload} /></div>
        ) : rows.length === 0 ? (
          <div className="border-t p-4">
            <EmptyState
              icon={SearchX}
              title={hasFilters ? "No students found" : "No students yet"}
              description={hasFilters ? "No records match your search or filters. Try adjusting them or clear all filters." : "Admitted students will appear here."}
            />
          </div>
        ) : (
          <div className="stack-wide overflow-x-auto border-t">
            <table role="table" className="w-full min-w-[920px] text-sm">
              <thead role="rowgroup">
                <tr role="row" className="border-b bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th role="columnheader" className="px-5 py-2.5 font-medium">Student ID</th>
                  <th role="columnheader" className="px-3 py-2.5 font-medium">Student Name</th>
                  <th role="columnheader" className="px-3 py-2.5 font-medium">Mobile</th>
                  <th role="columnheader" className="px-3 py-2.5 font-medium">Program</th>
                  <th role="columnheader" className="px-3 py-2.5 text-right font-medium">Total Payable</th>
                  <th role="columnheader" className="px-3 py-2.5 text-right font-medium">Total Paid</th>
                  <th role="columnheader" className="px-3 py-2.5 text-right font-medium">Outstanding Due</th>
                  <th role="columnheader" className="px-3 py-2.5 font-medium">Status</th>
                  <th role="columnheader" className="px-5 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody role="rowgroup" className="divide-y">
                {rows.map((s) => (
                  <tr role="row" key={s.id} className="transition-colors hover:bg-muted/40">
                    <td role="cell" data-label="Student ID" className="px-5 py-3 font-mono text-xs text-muted-foreground">{s.studentCode}</td>
                    <td role="cell" data-label="Student Name" className="px-3 py-3">
                      <Link to={`/students/${s.id}`} className="font-medium hover:text-primary hover:underline">
                        {s.name}
                      </Link>
                    </td>
                    <td role="cell" data-label="Mobile" className="px-3 py-3 tabular-nums text-muted-foreground">{s.mobile}</td>
                    <td role="cell" data-label="Program" className="px-3 py-3 text-muted-foreground">{s.programName}</td>
                    <td role="cell" data-label="Total Payable" className="px-3 py-3 text-right tabular-nums">{formatBDT(s.totalPayable)}</td>
                    <td role="cell" data-label="Total Paid" className="px-3 py-3 text-right tabular-nums">{formatBDT(s.totalPaid)}</td>
                    <td role="cell" data-label="Outstanding Due" className={`px-3 py-3 text-right font-medium tabular-nums ${s.due > 0 ? "text-rose-700" : "text-muted-foreground"}`}>
                      {formatBDT(s.due)}
                    </td>
                    <td role="cell" data-label="Status" className="px-3 py-3">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${statusStyle[paymentStatus(s.totalPaid, s.due)].cls}`}>
                        {statusStyle[paymentStatus(s.totalPaid, s.due)].label}
                      </span>
                    </td>
                    <td role="cell" data-label="" className="px-5 py-3 text-right">
                      <Button variant="outline" size="sm" render={<Link to={`/students/${s.id}`} />} nativeButton={false}>View</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {students.data && filtered.length > 0 && (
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
