interface TagProps {
  children: string
  // Glass pill, for tags that sit directly on a sky tile
  glass?: boolean
}

export function Tag({ children, glass = false }: TagProps) {
  return (
    <span
      className={`text-ink rounded-full px-3 py-1 text-sm ${glass ? 'glass-tint' : 'bg-soft'}`}
    >
      {children}
    </span>
  )
}
