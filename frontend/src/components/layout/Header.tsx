import { Menu } from "lucide-react"
import { useLocation } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { BranchSelect } from "@/features/branch/BranchSelect"
import { navItems } from "./nav"

export function Header({ onMenuClick }: { onMenuClick: () => void }) {
  const { pathname } = useLocation()
  const title =
    navItems.find((n) => (n.to === "/" ? pathname === "/" : pathname.startsWith(n.to)))
      ?.label ?? "Not found"

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-card/90 px-4 backdrop-blur sm:px-6">
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={onMenuClick}
        aria-label="Open navigation"
      >
        <Menu />
      </Button>
      <h1 className="min-w-0 truncate text-base font-semibold tracking-tight">{title}</h1>
      <BranchSelect />
    </header>
  )
}
