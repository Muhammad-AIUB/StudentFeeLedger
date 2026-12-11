import { Receipt } from "lucide-react"
import { EmptyState } from "@/components/EmptyState"
import { PageHeader } from "@/components/PageHeader"

export default function FeesPage() {
  return (
    <>
      <PageHeader title="Fees & Dues" description="Track fee records and outstanding balances." />
      <EmptyState
        icon={Receipt}
        title="No fee records yet"
        description="Fee ledger entries will appear here once the backend is connected."
      />
    </>
  )
}
