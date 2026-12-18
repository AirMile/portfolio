import { m } from 'motion/react'
import { ReactNode } from 'react'

interface PageTransitionProps {
  children: ReactNode
  className?: string
  skipInitial?: boolean // Skip the fade on a fresh page load
}

// A short fade-in only. The old page is not animated out first, so the new
// page is on screen as soon as the route changes.
export function PageTransition({
  children,
  className,
  skipInitial = false,
}: PageTransitionProps) {
  return (
    <m.div
      className={className}
      initial={skipInitial ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
    >
      {children}
    </m.div>
  )
}
