import { BrowserRouter, Route, Routes } from "react-router-dom"
import { BranchProvider } from "@/features/branch/BranchProvider"
import { AppLayout } from "@/components/layout/AppLayout"
import AdmissionPage from "@/pages/AdmissionPage"
import DailyCollectionPage from "@/pages/DailyCollectionPage"
import DashboardPage from "@/pages/DashboardPage"
import FeesPage from "@/pages/FeesPage"
import NotFoundPage from "@/pages/NotFoundPage"
import SetupPage from "@/pages/SetupPage"
import StudentDetailPage from "@/pages/StudentDetailPage"
import StudentsPage from "@/pages/StudentsPage"

export default function App() {
  return (
    <BrowserRouter>
      <BranchProvider>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="students" element={<StudentsPage />} />
            <Route path="students/new" element={<AdmissionPage />} />
            <Route path="students/:studentId" element={<StudentDetailPage />} />
            <Route path="collection" element={<DailyCollectionPage />} />
            <Route path="fees" element={<FeesPage />} />
            <Route path="setup" element={<SetupPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BranchProvider>
    </BrowserRouter>
  )
}
