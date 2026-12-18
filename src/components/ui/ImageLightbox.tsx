import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { m, AnimatePresence } from 'motion/react'

interface ImageLightboxProps {
  images: string[]
  index: number | null
  title: string
  onClose: () => void
  onNext: () => void
  onPrev: () => void
  hasNext: boolean
  hasPrev: boolean
}

export function ImageLightbox({
  images,
  index,
  title,
  onClose,
  onNext,
  onPrev,
  hasNext,
  hasPrev,
}: ImageLightboxProps) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const isOpen = index !== null

  // The overlay lives on <body>, far from the image in tab order: move focus
  // into it on open and hand it back to the opener on close.
  useEffect(() => {
    if (!isOpen) return
    const opener = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    return () => opener?.focus?.()
  }, [isOpen])

  // Rendered on <body>: the page sits in its own stacking context (sky-tile),
  // so from inside it the overlay could never cover the fixed site header.
  return createPortal(
    <AnimatePresence>
      {index !== null && (
        <m.div
          className="bg-scrim/95 fixed inset-0 z-50 flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <button
            ref={closeRef}
            className="border-on-scrim/70 bg-scrim text-on-scrim hover:bg-scrim/80 focus-visible:ring-scrim focus-visible:outline-on-scrim absolute top-4 right-4 z-10 rounded-full border p-3 transition-colors focus-visible:ring-4"
            onClick={(e) => {
              e.stopPropagation()
              onClose()
            }}
            aria-label="Close"
          >
            <svg
              className="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>

          {hasPrev && (
            <button
              className="border-on-scrim/70 bg-scrim text-on-scrim hover:bg-scrim/80 focus-visible:ring-scrim focus-visible:outline-on-scrim absolute left-4 z-10 rounded-full border p-3 transition-colors focus-visible:ring-4"
              onClick={(e) => {
                e.stopPropagation()
                onPrev()
              }}
            >
              <svg
                className="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 19l-7-7 7-7"
                />
              </svg>
            </button>
          )}

          <m.img
            key={images[index]}
            src={images[index]}
            alt={`${title} screenshot ${index + 1}`}
            className="text-on-scrim max-h-[90vh] max-w-[90vw] cursor-pointer rounded-lg object-contain"
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: 'tween', duration: 0.2, ease: 'easeOut' }}
            onClick={(e) => {
              e.stopPropagation()
              if (hasNext) onNext()
              else onClose()
            }}
          />

          {hasNext && (
            <button
              className="border-on-scrim/70 bg-scrim text-on-scrim hover:bg-scrim/80 focus-visible:ring-scrim focus-visible:outline-on-scrim absolute right-4 z-10 rounded-full border p-3 transition-colors focus-visible:ring-4"
              onClick={(e) => {
                e.stopPropagation()
                onNext()
              }}
            >
              <svg
                className="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 5l7 7-7 7"
                />
              </svg>
            </button>
          )}

          {images.length > 1 && (
            <div className="bg-scrim/70 text-on-scrim absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full px-4 py-2 text-sm backdrop-blur-sm">
              {index + 1} / {images.length}
            </div>
          )}
        </m.div>
      )}
    </AnimatePresence>,
    document.body
  )
}
