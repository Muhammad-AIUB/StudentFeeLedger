import { X } from "lucide-react"
import { useState } from "react"
import { Outlet } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Header } from "./Header"
import { Sidebar } from "./Sidebar"

export function AppLayout() {
  const [open, setOpen] = useState(false)

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">
        <Sidebar />
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-foreground/40"
            onClick={() => setOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-64 shadow-xl">
            <Sidebar onNavigate={() => setOpen(false)} />
            <Button
              variant="ghost"
              size="icon-sm"
              className="absolute top-4 right-3 text-sidebar-foreground hover:bg-sidebar-accent hover:text-white"
              onClick={() => setOpen(false)}
              aria-label="Close navigation"
            >
              <X />
            </Button>
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <Header onMenuClick={() => setOpen(true)} />
        <main className="mx-auto max-w-7xl p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
