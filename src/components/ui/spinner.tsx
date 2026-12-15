import { cn } from "cn"
import { copy } from "@/copy"
import { Loader2Icon } from "lucide-react"

function Spinner({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <Loader2Icon data-slot="spinner" role="status" aria-label={copy.empty.loading.skeletonAria} className={cn("size-4 animate-spin", className)} {...props} />
  )
}

export { Spinner }
