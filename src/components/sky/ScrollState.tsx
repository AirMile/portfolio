import { useEffect } from 'react'

/*
 * Sets `data-scrolling` on <html> while the page scrolls (and 150 ms after).
 * Glass moving over the sky has to rasterise its blur again every frame, so
 * index.css drops the blur while scrolling and restores it at rest. Straight
 * on the DOM, so a scroll step costs no React render.
 */
export function ScrollState() {
  useEffect(() => {
    const root = document.documentElement
    let timer: number | undefined
    const onScroll = () => {
      root.dataset.scrolling = ''
      window.clearTimeout(timer)
      timer = window.setTimeout(() => delete root.dataset.scrolling, 150)
    }
    window.addEventListener('scroll', onScroll, {
      passive: true,
      capture: true,
    })
    return () => {
      window.removeEventListener('scroll', onScroll, { capture: true })
      window.clearTimeout(timer)
      delete root.dataset.scrolling
    }
  }, [])
  return null
}
