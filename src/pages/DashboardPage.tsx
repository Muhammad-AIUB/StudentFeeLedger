import { LayoutDashboard } from "lucide-react"
import { EmptyState } from "@/components/EmptyState"
import { PageHeader } from "@/components/PageHeader"

export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" description="Overview of fees and outstanding dues." />
      <EmptyState
        icon={LayoutDashboard}
        title="No data yet"
        description="Summary cards and recent activity will appear here once the backend is connected."
      />
    </>
  )
}
