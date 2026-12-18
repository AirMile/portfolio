import type { Composition, MeshPoint, SkyColor } from './mesh'

/*
 * The skies of the light tiles as mesh gradients (see mesh.ts), ported from
 * AERTX. x and y in %, y pointing down. Each line is one row of the 4x4 grid,
 * left to right. Corners stay in the corners and edge points on their edge.
 *
 * The baked images in public/sky/ are rendered from these same points, so the
 * live canvas and the still image match. Change a point here and the image no
 * longer lines up.
 */

function p(x: number, y: number, color: SkyColor): MeshPoint {
  return { x, y, color }
}

// prettier-ignore
export const COMPOSITIONS = {
  /*
   * Home: sky blue with one white sweep from the top to the middle, steel in
   * the bottom corners. The middle stays light: that is where the text sits.
   */
  day: {
    wide: [
      p(0, 0, "hemel"), p(33, 0, "ijs"), p(67, 0, "hemel"), p(100, 0, "hemel"),
      p(0, 45, "hemel"), p(48, 30, "ijs"), p(82, 30, "hemel"), p(100, 28, "hemel"),
      p(0, 72, "hemel"), p(40, 66, "ijs"), p(74, 74, "hemel"), p(100, 70, "hemel"),
      p(0, 100, "hemel"), p(33, 100, "staal"), p(67, 100, "hemel"), p(100, 100, "staal"),
    ],
    tall: [
      p(0, 0, "hemel"), p(33, 0, "ijs"), p(67, 0, "hemel"), p(100, 0, "hemel"),
      p(0, 42, "hemel"), p(45, 35, "ijs"), p(82, 32, "hemel"), p(100, 30, "hemel"),
      p(0, 70, "hemel"), p(38, 62, "ijs"), p(76, 76, "hemel"), p(100, 72, "hemel"),
      p(0, 100, "hemel"), p(33, 100, "staal"), p(67, 100, "hemel"), p(100, 100, "staal"),
    ],
  },
  /*
   * Project detail: light at the top, sky blue in the middle and steel as the
   * darkest band at the bottom.
   */
  horizon: {
    wide: [
      p(0, 0, "ijs"), p(33, 0, "ijs"), p(67, 0, "ijs"), p(100, 0, "ijs"),
      p(0, 36, "hemel"), p(30, 32, "ijs"), p(66, 38, "ijs"), p(100, 34, "hemel"),
      p(0, 66, "hemel"), p(34, 70, "hemel"), p(70, 64, "hemel"), p(100, 68, "hemel"),
      p(0, 100, "staal"), p(33, 100, "staal"), p(67, 100, "staal"), p(100, 100, "staal"),
    ],
    tall: [
      p(0, 0, "ijs"), p(33, 0, "ijs"), p(67, 0, "ijs"), p(100, 0, "ijs"),
      p(0, 34, "hemel"), p(32, 30, "ijs"), p(68, 36, "ijs"), p(100, 32, "hemel"),
      p(0, 64, "hemel"), p(36, 68, "hemel"), p(72, 62, "hemel"), p(100, 66, "hemel"),
      p(0, 100, "staal"), p(33, 100, "staal"), p(67, 100, "staal"), p(100, 100, "staal"),
    ],
  },
} satisfies Record<string, Composition>

export type MeshVariant = keyof typeof COMPOSITIONS

/** Path of the baked image under public/. */
export function skyImage(variant: MeshVariant, orientation: keyof Composition) {
  return `/sky/${variant}-${orientation}.webp`
}
