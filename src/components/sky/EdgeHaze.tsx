import { useEffect, useRef } from 'react'

// Scroll distance in one direction before the haze is fully on or off
const RAMP = 96

/**
 * Haze along the top edge of the screen, ported from AERTX: what scrolls out
 * at the top dissolves into it. Only while scrolling down; going up the edge
 * stays sharp, because that is where the content comes from.
 *
 * On or off is a leaky counter (dir: -1..1), not a switch on every scroll
 * event, or the haze flickers on each small trackpad correction. It fades
 * out at the very top of the page and over the dark closing tile, where
 * light haze on navy reads as a stripe.
 */
export function EdgeHaze() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    let band = 0
    // Dark tiles, top to bottom, measured from the top of the page
    let dark: [number, number][] = []
    let frame = 0
    let lastY = window.scrollY
    let dir = 0

    // Remember positions, so a scroll frame only calculates and never measures
    const measure = () => {
      band = el.offsetHeight
      const y = window.scrollY
      dark = Array.from(document.querySelectorAll('.sky-deep'), (tile) => {
        const rect = tile.getBoundingClientRect()
        return [rect.top + y, rect.bottom + y]
      })
      update()
    }

    const update = () => {
      frame = 0
      if (!band) return
      const y = window.scrollY
      dir = Math.max(-1, Math.min(1, dir + (y - lastY) / RAMP))
      lastY = y
      let covered = 0
      for (const [start, end] of dark) {
        covered += Math.max(0, Math.min(end, y + band) - Math.max(start, y))
      }
      const room = Math.max(0, Math.min(1, y / band, 1 - covered / band))
      // Scrolled up (dir < 0) counts as off, not as less than off
      el.style.opacity = String(room * Math.max(0, dir))
    }

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }

    // The page grows (images, another route) or the window changes: measure again
    const resize = new ResizeObserver(measure)
    resize.observe(document.body)
    resize.observe(document.documentElement)
    window.addEventListener('scroll', onScroll, { passive: true })
    measure()
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  return <div ref={ref} aria-hidden="true" className="edge-haze" />
}
