import type { StudentCourse } from "@/api/types"
import { formatBDT } from "../format"

interface Props {
  lines: StudentCourse[]
  totalPayable: number
}

export function FeeBreakdown({ lines, totalPayable }: Props) {
  return (
    <section className="mb-6 rounded-xl border bg-card shadow-sm">
      <div className="px-5 py-4">
        <h3 className="font-semibold">Course-wise Fee Breakdown</h3>
        <p className="text-sm text-muted-foreground">Fees and discounts as fixed at the time of admission.</p>
      </div>
      <div className="stack-narrow overflow-x-auto border-t">
        <table role="table" className="w-full min-w-[520px] text-sm">
          <thead role="rowgroup">
            <tr role="row" className="border-b bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th role="columnheader" className="px-5 py-2.5 font-medium">Course Name</th>
              <th role="columnheader" className="px-3 py-2.5 text-right font-medium">Original Fee</th>
              <th role="columnheader" className="px-3 py-2.5 text-right font-medium">Discount</th>
              <th role="columnheader" className="px-5 py-2.5 text-right font-medium">Final Payable</th>
            </tr>
          </thead>
          <tbody role="rowgroup" className="divide-y">
            {lines.map((l) => (
              <tr role="row" key={l.courseId}>
                <td role="cell" data-label="Course Name" className="px-5 py-3 font-medium">{l.courseName}</td>
                <td role="cell" data-label="Original Fee" className="px-3 py-3 text-right tabular-nums">{formatBDT(l.fee)}</td>
                <td role="cell" data-label="Discount" className="px-3 py-3 text-right tabular-nums text-muted-foreground">
                  {l.discountAmount > 0 ? `−${formatBDT(l.discountAmount)}` : formatBDT(0)}
                </td>
                <td role="cell" data-label="Final Payable" className="px-5 py-3 text-right font-medium tabular-nums">{formatBDT(l.payableAmount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between border-t bg-muted/40 px-5 py-3 text-sm">
        <span className="font-medium">Total Payable</span>
        <span className="text-base font-semibold tabular-nums">{formatBDT(totalPayable)}</span>
      </div>
    </section>
  )
}
