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
      <div className="overflow-x-auto border-t">
        <table className="w-full min-w-[520px] text-sm">
          <thead>
            <tr className="border-b bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="px-5 py-2.5 font-medium">Course Name</th>
              <th className="px-3 py-2.5 text-right font-medium">Original Fee</th>
              <th className="px-3 py-2.5 text-right font-medium">Discount</th>
              <th className="px-5 py-2.5 text-right font-medium">Final Payable</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {lines.map((l) => (
              <tr key={l.courseId}>
                <td className="px-5 py-3 font-medium">{l.courseName}</td>
                <td className="px-3 py-3 text-right tabular-nums">{formatBDT(l.fee)}</td>
                <td className="px-3 py-3 text-right tabular-nums text-muted-foreground">
                  {l.discountAmount > 0 ? `−${formatBDT(l.discountAmount)}` : formatBDT(0)}
                </td>
                <td className="px-5 py-3 text-right font-medium tabular-nums">{formatBDT(l.payableAmount)}</td>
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
