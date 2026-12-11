import { CalendarCheck, LayoutDashboard, Receipt, Settings, Users, type LucideIcon } from "lucide-react"

export interface NavItem {
  label: string
  to: string
  icon: LucideIcon
}

export const navItems: NavItem[] = [
  { label: "Dashboard", to: "/", icon: LayoutDashboard },
  { label: "Students", to: "/students", icon: Users },
  { label: "Daily Collection", to: "/collection", icon: CalendarCheck },
  { label: "Fees & Dues", to: "/fees", icon: Receipt },
  { label: "Setup", to: "/setup", icon: Settings },
]
