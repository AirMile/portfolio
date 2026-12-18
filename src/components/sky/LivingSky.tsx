import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { getQuality } from '@/lib/quality'
import type { MeshVariant } from '@/lib/sky/compositions'
import type { SkyCursor } from '@/lib/sky/moods'
import type { LivingSkyHandle } from './living-sky-engine'

/*
 * Only where it adds something: with a mouse to let the sky bend along, at
 * every width. Touchscreens keep the still image, and so do those who want
 * less motion. No width limit: the engine only computes while something is
 * moving, so a narrow window costs no more than a wide one.
 */
const QUERY =
  '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)'

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(QUERY)
  mql.addEventListener('change', onChange)
  return () => mql.removeEventListener('change', onChange)
}

type LivingSkyProps = { variant: MeshVariant; cursor?: Partial<SkyCursor> }

/**
 * The living sky: lays a WebGL canvas over the still image of a tile. It
 * draws the same mesh, so the transition cannot be seen; on hover it shifts
 * along. If WebGL fails, the canvas disappears and the image stays. That
 * image is therefore always the first paint; this is a layer on top.
 */
export function LivingSky({ variant, cursor }: LivingSkyProps) {
  // False during hydration, like the server: no difference in the HTML.
  const enabled = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false
  )
  const [failed, setFailed] = useState(false)
  const handleFail = useCallback(() => setFailed(true), [])

  if (!enabled || failed) return null
  /*
   * A fresh canvas per variant (and cursor, which also restarts the engine).
   * The funnel stays put on navigation and gets a different sky per page;
   * the same canvas then stayed `ready` with the last frame of the old sky
   * on it, until the first hover made it jump.
   */
  return (
    <LivingCanvas
      key={`${variant}|${JSON.stringify(cursor)}`}
      variant={variant}
      cursor={cursor}
      onFail={handleFail}
    />
  )
}

function LivingCanvas({
  variant,
  cursor,
  onFail,
}: LivingSkyProps & { onFail: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)
  const cursorKey = JSON.stringify(cursor)

  /*
   * Only start once the mouse first moves over the tile. Every tile is its
   * own WebGL context and a browser keeps only a handful open; this way only
   * the tiles someone really goes over get one. Until then the canvas is
   * empty and invisible, and costs nothing.
   */
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    let handle: LivingSkyHandle | null = null
    let cancelled = false

    function onFirstMove(event: PointerEvent) {
      // The tile, not the canvas: that still sticks in view when the tile
      // slides away.
      const rect = (
        canvas?.closest('[data-sky]') ?? canvas
      )?.getBoundingClientRect()
      if (!rect) return
      const { clientX, clientY } = event
      if (clientX < rect.left || clientX > rect.right) return
      if (clientY < rect.top || clientY > rect.bottom) return
      window.removeEventListener('pointermove', onFirstMove)
      // If this machine does not run it smoothly (lib/quality.ts), the image
      // stays.
      if (getQuality() >= 3) return
      // Loaded separately: whoever never goes over a tile does not download
      // the engine.
      import('./living-sky-engine').then(({ startLivingSky }) => {
        if (cancelled || !canvas) return
        handle = startLivingSky(canvas, variant, {
          cursor: cursorKey
            ? (JSON.parse(cursorKey) as Partial<SkyCursor>)
            : undefined,
          onReady: () => setReady(true),
          onFail,
          startAt: { clientX, clientY },
        })
        if (!handle) onFail()
      }, onFail)
    }

    window.addEventListener('pointermove', onFirstMove, { passive: true })
    return () => {
      cancelled = true
      window.removeEventListener('pointermove', onFirstMove)
      handle?.destroy()
    }
  }, [variant, onFail, cursorKey])

  return (
    // No aria-hidden needed: SkyTile's sky layer already is that.
    <canvas ref={ref} className="sky-live" data-ready={ready || undefined} />
  )
}
