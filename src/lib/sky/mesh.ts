/*
 * Mesh gradient, like the shader fill "Mesh gradient" in Figma: a grid of
 * 4×4 points, each with a position and a colour. Between the points the
 * surface flows bicubically (Catmull-Rom), so it passes through every point
 * and bends gently along when you move one.
 *
 * A faithful port of Figma's own shader (`meshPosition`/`meshColor`), so
 * points from the Figma panel give the same image here. One source for two
 * painters: scripts/render-sky.ts bakes the still skies from it at build
 * time, and the living sky in the hero draws with it every frame.
 */

/*
 * The four sky colours. Here and not as a --pal-*-token in src/index.css:
 * the build renders the skies to images and cannot read CSS.
 *
 * `staal` is the deepest blue, not a grey: the grey-blue it used to be
 * (#a4c0d7) read as a dark rain cloud next to sky blue. Just as bright as
 * before, so no sky crosses the threshold in mesh.test.ts.
 */
export const SKY_COLORS = {
  ijs: '#e5f2ff',
  hemel: '#aad2f6',
  staal: '#98c1ea',
} as const

export type SkyColor = keyof typeof SKY_COLORS

/** One handle as in the Figma panel: x and y in %, y pointing down. */
export type MeshPoint = { x: number; y: number; color: SkyColor }

/** Sixteen points, row by row: p00 p10 p20 p30, p01 … p33. */
export type Mesh = readonly MeshPoint[]

/** Landscape for wide screens, portrait for phones. */
export type Composition = { wide: Mesh; tall: Mesh }

/*
 * Cells per side. Figma uses 128, but the colour flows so softly that 64 is
 * indistinguishable from it, and the hero computes this every frame.
 */
export const TESSELLATION = 64

/**
 * Floats per vertex in the vertex buffer: x, y (0–1, y pointing down),
 * r, g, b (linear).
 */
export const VERTEX_STRIDE = 5

/**
 * Positions (0–1) and linear colours of the sixteen points, flat for the
 * calculation loop.
 */
export type MeshState = { positions: Float32Array; colors: Float32Array }

function srgbToLinear(value: number) {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

/** Hex to linear light: Figma blends colours in that, not in sRGB. */
export function hexToLinear(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16)
  return [
    srgbToLinear(((n >> 16) & 255) / 255),
    srgbToLinear(((n >> 8) & 255) / 255),
    srgbToLinear((n & 255) / 255),
  ]
}

export function meshState(mesh: Mesh): MeshState {
  const positions = new Float32Array(32)
  const colors = new Float32Array(48)
  mesh.forEach((point, i) => {
    positions[i * 2] = point.x / 100
    positions[i * 2 + 1] = point.y / 100
    colors.set(hexToLinear(SKY_COLORS[point.color]), i * 3)
  })
  return { positions, colors }
}

type Axis = { indices: Int32Array; weights: Float32Array }

/*
 * Per sample along an axis: which four points count and with what weight.
 * The edge indices are clamped as in Figma, so at the edge the edge point
 * counts twice instead of a point outside the grid.
 */
function axis(n: number): Axis {
  const indices = new Int32Array((n + 1) * 4)
  const weights = new Float32Array((n + 1) * 4)
  for (let s = 0; s <= n; s++) {
    const scaled = (s / n) * 3
    const i = Math.min(Math.floor(scaled), 2)
    const t = scaled - i
    const t2 = t * t
    const t3 = t2 * t
    indices.set([Math.max(i - 1, 0), i, i + 1, Math.min(i + 2, 3)], s * 4)
    weights.set(
      [
        0.5 * (-t + 2 * t2 - t3),
        0.5 * (2 - 5 * t2 + 3 * t3),
        0.5 * (t + 4 * t2 - 3 * t3),
        0.5 * (-t2 + t3),
      ],
      s * 4
    )
  }
  return { indices, weights }
}

const axes = new Map<number, Axis>()

/**
 * Computes the surface into a grid of (n+1)² vertices. Writes into `out`
 * when it is passed, so the hero does not have to allocate every frame.
 */
export function tessellate(
  state: MeshState,
  n = TESSELLATION,
  out = new Float32Array((n + 1) * (n + 1) * VERTEX_STRIDE)
) {
  let a = axes.get(n)
  if (!a) {
    a = axis(n)
    axes.set(n, a)
  }
  const { positions, colors } = state
  let o = 0
  for (let row = 0; row <= n; row++) {
    for (let column = 0; column <= n; column++) {
      let x = 0
      let y = 0
      let r = 0
      let g = 0
      let b = 0
      for (let j = 0; j < 4; j++) {
        const wy = a.weights[row * 4 + j]
        const py = a.indices[row * 4 + j] * 4
        for (let i = 0; i < 4; i++) {
          const w = wy * a.weights[column * 4 + i]
          const p = py + a.indices[column * 4 + i]
          x += w * positions[p * 2]
          y += w * positions[p * 2 + 1]
          r += w * colors[p * 3]
          g += w * colors[p * 3 + 1]
          b += w * colors[p * 3 + 2]
        }
      }
      out[o] = x
      out[o + 1] = y
      // Catmull-Rom overshoots the points; Figma clamps the colour too.
      out[o + 2] = Math.min(1, Math.max(0, r))
      out[o + 3] = Math.min(1, Math.max(0, g))
      out[o + 4] = Math.min(1, Math.max(0, b))
      o += VERTEX_STRIDE
    }
  }
  return out
}

/** Two triangles per cell, in the same order as Figma. */
export function meshIndices(n = TESSELLATION) {
  const side = n + 1
  const indices = new Uint16Array(n * n * 6)
  let o = 0
  for (let row = 0; row < n; row++) {
    for (let column = 0; column < n; column++) {
      const topLeft = row * side + column
      const bottomLeft = topLeft + side
      indices.set(
        [
          topLeft,
          bottomLeft,
          topLeft + 1,
          topLeft + 1,
          bottomLeft,
          bottomLeft + 1,
        ],
        o
      )
      o += 6
    }
  }
  return indices
}

/** Which edge a point has to stay on, or `null` for an inner point. */
export function edgeOf(index: number): { x?: number; y?: number } | null {
  const column = index % 4
  const row = Math.floor(index / 4)
  const x = column === 0 ? 0 : column === 3 ? 100 : undefined
  const y = row === 0 ? 0 : row === 3 ? 100 : undefined
  return x === undefined && y === undefined ? null : { x, y }
}
