import { Users } from "lucide-react"
import { EmptyState } from "@/components/EmptyState"
import { PageHeader } from "@/components/PageHeader"

export default function StudentsPage() {
  return (
    <>
      <PageHeader title="Students" description="Manage student records." />
      <EmptyState
        icon={Users}
        title="No students yet"
        description="The student list will appear here once the backend is connected."
      />
    </>
  )
}
