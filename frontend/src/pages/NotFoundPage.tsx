import { Link } from "react-router-dom"
import { buttonVariants } from "@/components/ui/button-variants"

export default function NotFoundPage() {
  return (
    <div className="py-24 text-center">
      <p className="text-sm font-medium text-primary">404</p>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight">Page not found</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        The page you are looking for does not exist.
      </p>
      <Link to="/" className={buttonVariants({ className: "mt-6" })}>
        Back to dashboard
      </Link>
    </div>
  )
}
