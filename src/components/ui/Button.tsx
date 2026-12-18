import { Link } from 'react-router-dom'
import { m } from 'motion/react'
import { SPRING_DEFAULT } from '@/lib/animation'

interface ButtonProps {
  children: React.ReactNode
  href?: string
  to?: string
  state?: object
  variant?: 'primary' | 'secondary' | 'glass'
  className?: string
  onClick?: () => void
  type?: 'button' | 'submit' | 'reset'
  disabled?: boolean
}

const motionProps = {
  whileHover: { scale: 1.02 },
  whileTap: { scale: 0.98 },
  transition: SPRING_DEFAULT,
}

export function Button({
  children,
  href,
  to,
  state,
  variant = 'primary',
  className = '',
  onClick,
  type = 'button',
  disabled = false,
}: ButtonProps) {
  const baseStyles =
    'inline-flex items-center justify-center px-6 py-3 font-medium rounded-full transition-colors'
  const variants = {
    primary: 'btn-shine bg-primary text-primary-ink hover:bg-primary-hover',
    secondary: 'bg-surface border border-control text-ink hover:bg-soft',
    // Only on a sky tile: glass needs a sky behind it
    glass: 'glass-frost text-ink hover:bg-surface/80',
  }
  const disabledStyles = disabled ? 'opacity-50 cursor-not-allowed' : ''

  const styles = `${baseStyles} ${variants[variant]} ${disabledStyles} ${className}`

  if (href) {
    return (
      <m.a href={href} className={styles} {...motionProps}>
        {children}
      </m.a>
    )
  }

  if (to) {
    return (
      <m.span {...motionProps} className="inline-block">
        <Link to={to} state={state} className={styles}>
          {children}
        </Link>
      </m.span>
    )
  }

  return (
    <m.button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={styles}
      {...motionProps}
    >
      {children}
    </m.button>
  )
}
