import type { ComponentProps } from 'react'
import { Link } from 'react-router'

type EntryLinkProps = Omit<ComponentProps<typeof Link>, 'to' | 'state'> & {
  to: string
}

/**
 * Landing app CTAs go straight to `/login`. The requested app path rides in
 * router state so an onboarded learner still lands on the page they clicked.
 */
export function EntryLink({ to, ...props }: EntryLinkProps) {
  return <Link to="/login" state={{ from: to }} {...props} />
}
