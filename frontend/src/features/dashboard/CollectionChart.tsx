import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { formatBDT } from "@/features/students/format"

export interface TrendPoint {
  /** Short label, e.g. "12 Dec". */
  day: string
  /** Net collection (payments received − reversed) for that Dhaka day, as reported by the backend. */
  amount: number
}

export function CollectionChart({ data }: { data: TrendPoint[] }) {
  return (
    <section className="rounded-xl border bg-card p-5 shadow-sm">
      <div className="mb-4">
        <h3 className="text-base font-semibold tracking-tight">Collection Overview</h3>
        <p className="text-sm text-muted-foreground">Net daily collection at this branch, last 7 days</p>
      </div>
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="collectionFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.18} />
                <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={52}
              tickFormatter={(v: number) => (Math.abs(v) >= 1000 ? `${v / 1000}k` : String(v))}
              tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
            />
            <Tooltip
              formatter={(v) => [formatBDT(Number(v)), "Net collection"]}
              contentStyle={{ borderRadius: 8, border: "1px solid var(--border)", fontSize: 12 }}
            />
            <Area type="monotone" dataKey="amount" stroke="var(--primary)" strokeWidth={2} fill="url(#collectionFill)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}
