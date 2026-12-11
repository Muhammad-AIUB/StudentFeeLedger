import { lazy, Suspense } from "react"
import { BrowserRouter, Route, Routes } from "react-router-dom"
import { BranchProvider } from "@/features/branch/BranchProvider"
import { AppLayout } from "@/components/layout/AppLayout"
import { LoadingView } from "@/components/StatusViews"
const AdmissionPage = lazy(() => import("@/pages/AdmissionPage"))
const DailyCollectionPage = lazy(() => import("@/pages/DailyCollectionPage"))
const DashboardPage = lazy(() => import("@/pages/DashboardPage"))
const FeesPage = lazy(() => import("@/pages/FeesPage"))
const NotFoundPage = lazy(() => import("@/pages/NotFoundPage"))
const SetupPage = lazy(() => import("@/pages/SetupPage"))
const StudentDetailPage = lazy(() => import("@/pages/StudentDetailPage"))
const StudentsPage = lazy(() => import("@/pages/StudentsPage"))

export default function App() {
  return (
    <BrowserRouter>
      <BranchProvider>
        <Suspense fallback={<LoadingView />}>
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
        </Suspense>
      </BranchProvider>
    </BrowserRouter>
  )
}
