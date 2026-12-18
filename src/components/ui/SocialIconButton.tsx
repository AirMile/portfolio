import { type ReactNode } from 'react'

interface SocialIconButtonProps {
  href: string
  label: string
  children: ReactNode
}

export function SocialIconButton({
  href,
  label,
  children,
}: SocialIconButtonProps) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="border-control text-ink-muted hover:bg-soft hover:text-ink flex h-12 w-12 items-center justify-center rounded-full border transition-colors"
      aria-label={label}
    >
      {children}
    </a>
  )
}
