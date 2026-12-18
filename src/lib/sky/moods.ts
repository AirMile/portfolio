/*
 * How the cursor moves the living sky, ported from AERTX. `brush` is in px so
 * the brush feels the same size on every tile.
 */
export type SkyCursor = {
  brush: number
  spring: number
  lean: number
  onePass: number
}

export const DEFAULT_CURSOR: SkyCursor = {
  brush: 220,
  spring: 3,
  lean: 0.3,
  onePass: 0.8,
}

/** Cloud layers and grain of a sky tile; the same on every tile, like AERTX. */
const CLOUDS = { scale: 1, speed: 1, opacity: 0.35 }
const GRAIN = 0.2

export function cloudStyle(): Record<`--${string}`, string> {
  const { scale, speed, opacity } = CLOUDS
  const style: Record<`--${string}`, string> = {
    '--sky-clouds': String(opacity),
    '--sky-grain': String(GRAIN),
  }

  // Computed here: the engine reads these with parseFloat, so no calc().
  for (const [layer, width, height, y, duration] of [
    ['a', 1600, 800, 0, 420],
    ['b', 2400, 1200, -380, 340],
  ] as const) {
    const seconds = Math.max(1, Math.round(duration / speed))
    style[`--cloud-w-${layer}`] = `${width * scale}px`
    style[`--cloud-h-${layer}`] = `${height * scale}px`
    style[`--cloud-y-${layer}`] = `${y * scale}px`
    style[`--cloud-t-${layer}`] = `${seconds}s`
    // Eight steps per second, like .sky-clouds in index.css.
    style[`--cloud-steps-${layer}`] = String(Math.round(seconds * 8))
  }

  return style
}
