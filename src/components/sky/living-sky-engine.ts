/*
 * The living sky of a tile: the same mesh gradient as the still image
 * underneath (lib/sky/mesh.ts), but here it lives along with the mouse. The
 * whole pattern drifts along calmly, on a slow spring, and where the mouse
 * goes it sweeps the haze away: there the sky turns fully blue. When the
 * mouse leaves, everything stays as you left it: the visitor sets down a
 * sky of their own. A click on the sky rolls the haze back in around the
 * click.
 *
 * Clouds float over the tile (.sky-clouds in src/index.css). Once this
 * engine is alive it draws them itself, in exactly the same place as the CSS
 * layer: this way a swept hole drifts right along with the clouds, and the
 * hole is truly free of clouds. For that the loop runs as long as the tile
 * is in view; out of view nothing is computed. Only started once the mouse
 * first moves over the tile, and only with a mouse (see
 * components/sky/LivingSky.tsx): phones download none of this.
 */
import {
  getQuality,
  lowerQuality,
  reportFrame,
  resetFrames,
  subscribeQuality,
  watchScrollStart,
} from '@/lib/quality'
import { COMPOSITIONS, type MeshVariant } from '@/lib/sky/compositions'
import type { Composition } from '@/lib/sky/mesh'
import {
  edgeOf,
  hexToLinear,
  meshIndices,
  meshState,
  SKY_COLORS,
  TESSELLATION,
  tessellate,
  VERTEX_STRIDE,
} from '@/lib/sky/mesh'
import { DEFAULT_CURSOR, type SkyCursor } from '@/lib/sky/moods'

/* Canvas relative to CSS pixels. A mesh has no sharp edges. */
const RENDER_SCALE = 0.5
/* From step 1 (lib/quality.ts): half the pixels, still soft. */
const LOW_RENDER_SCALE = 0.35
/*
 * How long after the last scroll step the sky runs on again, like the glass
 * in components/sky/ScrollState.tsx.
 */
const SCROLL_REST_MS = 150
/*
 * The whole pattern moves along with the mouse, corners and edges included.
 * That is why the sky zooms in a little at the first hover: then there is
 * room on every side to shift without the edge of the surface coming into
 * the tile. With the mouse against an edge it shifts ~15% of the tile.
 * Before, corners and edges were fixed and only the inner part bent; in a
 * soft pastel that read as a ripple around the cursor, not as movement.
 */
const ZOOM = 1.3
/* How far the mouse still pulls a point, as a share of the tile height. */
const REACH = 0.45
/*
 * How close points may get to the edge. If an inner point gets too close
 * to a corner, the corner colour pinches into a half-moon with a sharp
 * edge; if it touches the edge, a hard seam appears.
 */
const MARGIN = 0.12
/*
 * Time constant in seconds with which the haze lifts: the blue comes up
 * calmly, in about two seconds, and trails off instead of stopping.
 */
const CLEAR_TIME = 0.6
const RETURN_CORE = 0.5
const RETURN_SPEED = 600
const RETURN_TIME = 1
/*
 * After a click the brush does not sweep for a moment, in seconds, and then
 * comes up to strength calmly. Otherwise the mouse moving on after the
 * click sweeps the haze away before it is back, and the click feels like
 * nothing.
 */
const RECALL_PAUSE = 0.8
const RECALL_EASE = 0.6
/* What already does something on a click; the sky stays off those. */
const INTERACTIVE =
  "a, button, input, select, textarea, label, summary, [role='button'], [contenteditable]"
/*
 * Haze does not lift everywhere at once but in wisps. This is how large
 * they are, in CSS pixels, and how far a wisp can run ahead of or behind
 * the rest.
 */
const WISP = 140
const WISP_SPREAD = 0.6
/* Cell of the sweep mask in CSS pixels. Coarse is enough: the brush is soft. */
const MASK_CELL = 16
/*
 * The same threshold as .sky-mesh in src/index.css, so canvas and image are
 * equal.
 */
const WIDE_QUERY = '(min-width: 40rem)'
/*
 * Smaller than this nobody sees; then the mesh stands still and we do not
 * draw it again.
 */
const REST = 1e-4
/*
 * Cloud drift alone, like the CSS clouds, only asks for eight frames per
 * second.
 */
const IDLE_FRAME_MS = 125

export type LivingSkyHandle = { destroy: () => void }

const VERTEX = `#version 300 es
in vec2 aPos;
in vec3 aColor;
out vec3 vColor;
out vec2 vScreen;
void main() {
  vColor = aColor;
  vScreen = aPos;
  gl_Position = vec4(aPos.x * 2.0 - 1.0, 1.0 - aPos.y * 2.0, 0.0, 1.0);
}`

/*
 * The colour comes in linear, as Figma blends; only per pixel back to sRGB,
 * like in scripts/render-sky.ts. Where it was swept, it blends towards sky
 * blue, also linear, so the edge of the brush does not turn dull.
 */
const FRAGMENT = `#version 300 es
precision highp float;
in vec3 vColor;
in vec2 vScreen;
uniform sampler2D uWiped;
uniform sampler2D uClouds;
uniform vec3 uBlue;
uniform float uSpread;
uniform vec2 uSize;
uniform vec2 uMask;
uniform float uDrift;
uniform vec4 uLayerA;
uniform vec4 uLayerB;
uniform vec2 uCloudAlpha;
uniform vec3 uCloudColor;
out vec4 outColor;

// Keep all intermediate values small: the old variant reached ~1e10, where
// float32 has no decimals left. The same input then gave a different answer
// per call (and per GPU compiler, such as ANGLE/D3D on Windows): hard block
// edges in the wisps, while it was correct on a Mac.
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float wisps(vec2 p) {
  return 0.55 * noise(p) + 0.3 * noise(p * 2.03 + 17.0) + 0.15 * noise(p * 4.1 + 31.0);
}

void main() {
  // Where a wisp is thinner, it lifts sooner. Swept up to 1 it is blue
  // everywhere, and unswept haze everywhere: only the transition gets wisps.
  // The mask drifts along with the clouds; the wisps along it too.
  float wiped = texture(uWiped, vec2(vScreen.x * uMask.x + uMask.y, vScreen.y)).r;
  // Without wisps (uSpread 0), do not compute noise either.
  vec2 wispAt = (gl_FragCoord.xy - vec2(uDrift, 0.0)) / ${(WISP * RENDER_SCALE).toFixed(1)};
  float thin = uSpread > 0.0 ? wisps(wispAt) : 0.0;
  float clear = smoothstep(0.0, 1.0, wiped * (1.0 + uSpread) - uSpread * thin);
  vec3 c = max(mix(vColor, uBlue, clear), 0.0);
  vec3 color = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  // The clouds after that, in sRGB as the browser blends the CSS layer.
  // Where it was swept, they are gone: the hole is completely blue.
  vec2 px = vScreen * uSize;
  float fog = 1.0 - clear;
  float a = texture(uClouds, vec2(px.x * uLayerA.x + uLayerA.y, px.y * uLayerA.z + uLayerA.w)).a;
  float b = texture(uClouds, vec2(px.x * uLayerB.x + uLayerB.y, px.y * uLayerB.z + uLayerB.w)).a;
  color = mix(color, uCloudColor, a * uCloudAlpha.x * fog);
  color = mix(color, uCloudColor, b * uCloudAlpha.y * fog);
  // Dither: a soft gradient in 8 bits would otherwise show visible steps.
  color += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  outColor = vec4(color, 1.0);
}`

export function startLivingSky(
  canvas: HTMLCanvasElement,
  variant: MeshVariant,
  {
    onReady,
    onFail,
    startAt,
    cursor,
  }: {
    onReady: () => void
    onFail: () => void
    cursor?: Partial<SkyCursor>
    /** The movement that started the engine, so it already counts too. */
    startAt?: { clientX: number; clientY: number }
  }
): LivingSkyHandle | null {
  const cursorOptions = { ...DEFAULT_CURSOR, ...cursor }
  /*
   * Around the mouse the surface also bends towards it, as a share of the
   * distance between them. Smaller than when this was the whole effect
   * (0.5): the shifting carries now, this only gives the cursor something
   * to pull on.
   */
  const LEAN = cursorOptions.lean
  /*
   * The brush that sweeps the haze away: soft like a cloud, without a hard
   * core. Radius in CSS pixels, so it feels equally large on every tile; at
   * the edge ~5% of it is left. A core that turned blue in one go, with a
   * tight edge, looked like paint.
   */
  const BRUSH = cursorOptions.brush
  /*
   * How much haze one straight stroke removes in the middle of its track. At
   * 0.8 one stroke is already blue in the middle, over ~140 px, with wisps
   * along it; a second stroke (96%) sweeps the edge clear too. At 0.6 it
   * never became really blue: too subtle. Standing still sweeps nothing;
   * only moving counts.
   */
  const ONE_PASS = cursorOptions.onePass
  /*
   * The track the brush has to cover per stroke for ONE_PASS: the integral
   * of its profile, exp(-3·d²), straight through the middle.
   */
  const PASS_LENGTH = (BRUSH * Math.sqrt(Math.PI / 3)) / -Math.log(1 - ONE_PASS)
  /*
   * A click on the sky, not on something that does something itself, rolls
   * the haze back: as a ring that runs out from the click, in CSS pixels per
   * second. Only around the click, not over the whole tile: this way the
   * visitor puts haze back locally and does not sweep away everything they
   * had set down in one click. The radius is one and a half brushes; the
   * inner part becomes fully haze, beyond it fades out softly, so no circle
   * becomes visible. Coming back is slower than lifting, so it rolls in
   * instead of slamming shut.
   */
  const RETURN_RADIUS = BRUSH * 1.5
  /* Spring in rad/s, critically damped: still after about two seconds. */
  const SPRING = cursorOptions.spring

  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
    // No switch to a laptop's discrete GPU for a background.
    powerPreference: 'low-power',
    /*
     * Rather no sky than one the processor draws: without a real graphics
     * card the browser refuses then. The glass is just as laborious to
     * compute there, so straight to the lowest step.
     */
    failIfMajorPerformanceCaveat: true,
  })
  if (!gl) {
    if ('WebGL2RenderingContext' in window) {
      lowerQuality(3, {
        regel: 'WebGL geweigerd',
        uitleg: 'geen WebGL2-context met failIfMajorPerformanceCaveat',
      })
    }
    return null
  }

  function compile(type: number, source: string) {
    const shader = gl?.createShader(type)
    if (!gl || !shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn('[living-sky]', gl.getShaderInfoLog(shader))
      return null
    }
    return shader
  }

  const vertex = compile(gl.VERTEX_SHADER, VERTEX)
  const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT)
  const program = gl.createProgram()
  function cleanupProgram() {
    gl?.deleteProgram(program)
    gl?.deleteShader(vertex)
    gl?.deleteShader(fragment)
  }
  if (!vertex || !fragment) {
    cleanupProgram()
    return null
  }
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.bindAttribLocation(program, 0, 'aPos')
  gl.bindAttribLocation(program, 1, 'aColor')
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('[living-sky]', gl.getProgramInfoLog(program))
    cleanupProgram()
    return null
  }
  gl.useProgram(program)
  gl.uniform3f(
    gl.getUniformLocation(program, 'uBlue'),
    ...hexToLinear(SKY_COLORS.hemel)
  )
  const spreadLocation = gl.getUniformLocation(program, 'uSpread')
  const sizeLocation = gl.getUniformLocation(program, 'uSize')
  const maskLocation = gl.getUniformLocation(program, 'uMask')
  const driftLocation = gl.getUniformLocation(program, 'uDrift')
  const layerLocations = [
    gl.getUniformLocation(program, 'uLayerA'),
    gl.getUniformLocation(program, 'uLayerB'),
  ]
  const cloudAlphaLocation = gl.getUniformLocation(program, 'uCloudAlpha')
  gl.uniform3f(
    gl.getUniformLocation(program, 'uCloudColor'),
    247 / 255,
    250 / 255,
    253 / 255
  )

  /* ---------------------------------------------------------- the haze */

  /*
   * Where the mouse swept the haze away, per cell of MASK_CELL pixels over
   * the tile: `wiped` is where it is heading, `shown` how far it is now. The
   * GPU interpolates linearly between the cells, so the edge stays soft.
   */
  const bounds = canvas.getBoundingClientRect()
  const visibleColumns = Math.min(
    160,
    Math.max(8, Math.ceil(bounds.width / MASK_CELL))
  )
  /*
   * The mask runs a brush width further to the left of the tile. Whoever
   * sweeps right along the left edge also sweeps that part out of view, and
   * what drifts in afterwards is a soft edge instead of a straight line of
   * haze.
   */
  const offColumns = Math.ceil((BRUSH * 1.25) / (bounds.width / visibleColumns))
  const columns = visibleColumns + offColumns
  const rows = Math.min(160, Math.max(8, Math.ceil(bounds.height / MASK_CELL)))
  const wiped = new Float32Array(columns * rows)
  const shown = new Float32Array(columns * rows)
  const shownBytes = new Uint8Array(columns * rows)
  /*
   * How far the mask has drifted along, in CSS pixels: `drift` in total (for
   * the wisps), `maskShift` the part of a cell that is not yet processed.
   * `maskOrigin` gives where the first column then lies, left outside the
   * tile. Whole cells we really shift in the mask; fresh haze comes in from
   * the left, and what drifts off the tile on the right is gone.
   */
  let drift = 0
  let maskShift = 0

  function maskOrigin(cellWidth: number) {
    return maskShift - offColumns * cellWidth
  }
  const maskTexture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, maskTexture)
  // A row of the mask is not a multiple of four bytes.
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.R8,
    columns,
    rows,
    0,
    gl.RED,
    gl.UNSIGNED_BYTE,
    shownBytes
  )
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.uniform1i(gl.getUniformLocation(program, 'uWiped'), 0)

  /* -------------------------------------------------------- the clouds */

  /*
   * The two cloud layers as CSS places them: size, height, mirroring and
   * opacity we read from the style, the position from the running CSS
   * animation. This way there is one source, and the canvas falls exactly
   * over the CSS layer it replaces. Until the image is loaded, that CSS
   * layer simply stays visible.
   */
  const cloudsElement =
    canvas.parentElement?.querySelector<HTMLElement>('.sky-clouds') ?? null
  type CloudLayer = {
    width: number
    height: number
    y: number
    flip: boolean
    opacity: number
    animation: Animation | null
    duration: number
  }
  const cloudLayers: CloudLayer[] = []
  let cloudImage = ''
  if (cloudsElement) {
    for (const pseudo of ['::before', '::after'] as const) {
      const style = getComputedStyle(cloudsElement, pseudo)
      const animation =
        cloudsElement
          .getAnimations({ subtree: true })
          .find(
            (item) =>
              item.effect instanceof KeyframeEffect &&
              item.effect.pseudoElement === pseudo
          ) ?? null
      cloudLayers.push({
        width: Number.parseFloat(style.getPropertyValue('--cloud-w')) || 1,
        height: Number.parseFloat(style.getPropertyValue('--cloud-h')) || 1,
        y: Number.parseFloat(style.getPropertyValue('--cloud-y')) || 0,
        flip: style.scale.trim().startsWith('-'),
        opacity: Number.parseFloat(style.opacity) || 0,
        animation,
        duration:
          (Number.parseFloat(style.getPropertyValue('--cloud-t')) || 1) * 1000,
      })
      cloudImage ||= /url\("?(.*?)"?\)/.exec(style.backgroundImage)?.[1] ?? ''
    }
  }
  /*
   * The hole drifts along with the front layer, in CSS pixels per second.
   * The rear one goes faster and so slides over it, as clouds do.
   */
  const driftSpeed = cloudLayers[0]
    ? cloudLayers[0].width / (cloudLayers[0].duration / 1000)
    : 0

  const cloudTexture = gl.createTexture()
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D, cloudTexture)
  // Empty until the image is there; opacity 0 keeps it invisible then.
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    null
  )
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT)
  gl.uniform1i(gl.getUniformLocation(program, 'uClouds'), 1)
  gl.activeTexture(gl.TEXTURE0)
  gl.uniform2f(cloudAlphaLocation, 0, 0)

  if (cloudImage && cloudLayers.length === 2) {
    const image = new Image()
    image.src = cloudImage
    image.decode().then(
      () => {
        if (failed || !gl) return
        gl.activeTexture(gl.TEXTURE1)
        gl.bindTexture(gl.TEXTURE_2D, cloudTexture)
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          image
        )
        gl.activeTexture(gl.TEXTURE0)
        gl.uniform2f(
          cloudAlphaLocation,
          cloudLayers[0].opacity,
          cloudLayers[1].opacity
        )
        draw()
        // Now the canvas draws the clouds; the CSS layer above it yields
        // (src/index.css).
        canvas.dataset.clouds = ''
      },
      () => {
        // No image: then the CSS layer simply stays in place, without a hole.
      }
    )
  }

  /* Puts the layers at the position of their CSS animation, tile-sized. */
  function placeClouds(tileWidth: number) {
    if (!gl) return
    cloudLayers.forEach((layer, index) => {
      const time = Number(layer.animation?.currentTime ?? 0)
      const shift = ((time % layer.duration) / layer.duration) * layer.width
      // See .sky-clouds: the layer starts a tile to the left of the tile and
      // shifts to the right; mirrored, the image runs the other way.
      const scaleU = (layer.flip ? -1 : 1) / layer.width
      const offsetU = layer.flip
        ? ((tileWidth + shift) / layer.width) % 1
        : ((layer.width - shift) / layer.width) % 1
      gl.uniform4f(
        layerLocations[index],
        scaleU,
        offsetU,
        1 / layer.height,
        -layer.y / layer.height
      )
    })
  }

  /* ---------------------------------------------------------- the mesh */

  let orientation: keyof Composition = 'wide'
  let state = meshState(COMPOSITIONS[variant][orientation])
  const rest = state.positions.slice()
  const vertices = tessellate(state)

  /* Landscape or portrait, like the image underneath; again after a resize. */
  function orient() {
    const next = window.matchMedia(WIDE_QUERY).matches ? 'wide' : 'tall'
    if (next === orientation) return
    orientation = next
    state = meshState(COMPOSITIONS[variant][next])
    rest.set(state.positions)
  }
  const indices = meshIndices()

  const vao = gl.createVertexArray()
  const vertexBuffer = gl.createBuffer()
  const indexBuffer = gl.createBuffer()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer)
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW)
  const stride = VERTEX_STRIDE * 4
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, stride, 0)
  gl.enableVertexAttribArray(1)
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 8)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)

  let ready = false

  /* Recompute and draw the mesh: after a shift or resize. */
  function render() {
    if (!gl) return
    tessellate(state, TESSELLATION, vertices)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertices)
    draw()
  }

  /* Draw only: for when only the clouds and the mask have moved on. */
  function draw() {
    if (!gl) return
    const rect = canvas.getBoundingClientRect()
    gl.uniform2f(sizeLocation, rect.width, rect.height)
    const cellWidth = rect.width / visibleColumns
    const maskWidth = columns * cellWidth
    gl.uniform2f(
      maskLocation,
      rect.width / maskWidth,
      -maskOrigin(cellWidth) / maskWidth
    )
    gl.uniform1f(driftLocation, drift * scale)
    placeClouds(rect.width)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0)
    // Only visible once something is on it; an empty canvas is black.
    if (!ready) {
      ready = true
      onReady()
    }
  }

  let aspect = 1
  let scale = RENDER_SCALE

  function resize() {
    const rect = canvas.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    canvas.width = Math.max(1, Math.round(rect.width * scale))
    canvas.height = Math.max(1, Math.round(rect.height * scale))
    aspect = rect.width / rect.height
    orient()
    place()
    render()
    wake()
  }

  /* ---------------------------------------------------------- input */

  /*
   * What the mouse drives: where it is (x and y, as a share of the tile) and
   * how awake the sky is (0 is the still image, 1 zoomed in and following).
   * The spring sits on these three and not on the points themselves: those
   * we derive from them every frame, so an overshooting spring never pulls
   * an edge of the surface into the tile.
   */
  const current = new Float32Array([0.5, 0.5, 0])
  const goal = current.slice()
  const velocity = new Float32Array(3)

  function unit(value: number) {
    return Math.min(1, Math.max(-1, value))
  }

  /*
   * Puts the points down for the current state. First the surface bends
   * towards the mouse (LEAN), less and less further away; the distance
   * counts in tile heights, so the influence on a wide tile stays round
   * instead of oval. Corners stay fixed and edge points only shift along
   * their edge. After that everything zooms and shifts together, and never
   * shifts further than the zoom allows: this way the surface always fills
   * the whole tile.
   */
  function place() {
    const [x, y, awake] = current
    const zoom = 1 + (ZOOM - 1) * awake
    const room = (zoom - 1) / 2
    const shiftX = room * unit((x - 0.5) * 2)
    const shiftY = room * unit((y - 0.5) * 2)
    // The point of the surface that now lies under the mouse.
    const pointerX = (x - 0.5 - shiftX) / zoom + 0.5
    const pointerY = (y - 0.5 - shiftY) / zoom + 0.5
    const { positions } = state
    for (let i = 0; i < 16; i++) {
      const rx = rest[i * 2]
      const ry = rest[i * 2 + 1]
      const dx = pointerX - rx
      const dy = pointerY - ry
      const pull =
        LEAN * awake * Math.exp(-((dx * aspect) ** 2 + dy ** 2) / REACH ** 2)
      const edge = edgeOf(i)
      const bx = edge?.x === undefined ? keepOffEdge(rx + dx * pull, rx) : rx
      const by = edge?.y === undefined ? keepOffEdge(ry + dy * pull, ry) : ry
      positions[i * 2] = (bx - 0.5) * zoom + 0.5 + shiftX
      positions[i * 2 + 1] = (by - 0.5) * zoom + 0.5 + shiftY
    }
  }

  /*
   * Keeps a point MARGIN from the edge. A point that in the composition is
   * already closer to the edge may stay where it stands: at rest the surface
   * must be exactly the image underneath.
   */
  function keepOffEdge(value: number, origin: number) {
    return Math.min(
      Math.max(1 - MARGIN, origin),
      Math.max(Math.min(MARGIN, origin), value)
    )
  }

  let lastWipe: { x: number; y: number } | null = null
  let recalledAt = Number.NEGATIVE_INFINITY
  /*
   * Last mouse position in viewport pixels, for scroll: the mouse itself
   * stands still, but the tile slides underneath it. Without this the haze
   * stays in its place until the mouse really moves again.
   */

  /*
   * Sweeps the haze away along the stretch from the previous mouse state to
   * this one. Every cell loses haze according to how long the brush passed
   * close to it, so a fast stroke sweeps as deep as a slow one and
   * continuing to sweep makes it ever bluer. Computed in pixels, so the
   * brush stays round on a wide tile.
   */
  function wipe(x: number, y: number, width: number, height: number) {
    const from = lastWipe
    lastWipe = { x, y }
    if (!from) return
    // During the pause after a click the track does move along, so no
    // streak follows from the click afterwards.
    const since = (performance.now() - recalledAt) / 1000
    const strength = Math.min(
      1,
      Math.max(0, (since - RECALL_PAUSE) / RECALL_EASE)
    )
    if (strength === 0) return
    const ax = from.x * width
    const ay = from.y * height
    const sx = x * width - ax
    const sy = y * height - ay
    const length = Math.hypot(sx, sy)
    if (length === 0) return
    // In pieces of at most an eighth of a brush, otherwise the track counts
    // with gaps.
    const steps = Math.ceil(length / (BRUSH / 8))
    const reach = BRUSH * 1.25
    const cellWidth = width / visibleColumns
    const origin = maskOrigin(cellWidth)
    const cellHeight = height / rows
    const left = Math.max(
      0,
      Math.floor((Math.min(ax, ax + sx) - origin - reach) / cellWidth)
    )
    const right = Math.min(
      columns - 1,
      Math.ceil((Math.max(ax, ax + sx) - origin + reach) / cellWidth)
    )
    const top = Math.max(
      0,
      Math.floor((Math.min(ay, ay + sy) - reach) / cellHeight)
    )
    const bottom = Math.min(
      rows - 1,
      Math.ceil((Math.max(ay, ay + sy) + reach) / cellHeight)
    )
    for (let row = top; row <= bottom; row++) {
      for (let column = left; column <= right; column++) {
        const px = (column + 0.5) * cellWidth + origin - ax
        const py = (row + 0.5) * cellHeight - ay
        let depth = 0
        for (let k = 0; k < steps; k++) {
          const along = (k + 0.5) / steps
          const dx = px - along * sx
          const dy = py - along * sy
          depth += Math.exp((-3 * (dx * dx + dy * dy)) / (BRUSH * BRUSH))
        }
        const i = row * columns + column
        wiped[i] =
          1 -
          (1 - wiped[i]) *
            Math.exp((-depth * length * strength) / steps / PASS_LENGTH)
      }
    }
  }

  /*
   * The canvas stays stuck until the tile is completely gone
   * (components/sky/SkyTile.tsx), so while it slides away it lies partly
   * under the next tile. There it cannot be seen: a mouse above that tile
   * sweeps nothing here.
   */
  function overTile(clientX: number, clientY: number) {
    const tile = (
      canvas.closest('[data-sky]') ?? canvas
    ).getBoundingClientRect()
    return (
      clientY >= tile.top &&
      clientY <= tile.bottom &&
      clientX >= tile.left &&
      clientX <= tile.right
    )
  }

  /*
   * Only movements above the tile count. Outside the tile nothing happens,
   * so everything stays where the mouse left it.
   */
  function follow({ clientX, clientY }: { clientX: number; clientY: number }) {
    if (frozen) return
    const rect = canvas.getBoundingClientRect()
    const x = (clientX - rect.left) / rect.width
    const y = (clientY - rect.top) / rect.height
    if (x < 0 || x > 1 || y < 0 || y > 1 || !overTile(clientX, clientY)) {
      // If the mouse comes back, a new stroke begins there, not a streak
      // towards it.
      lastWipe = null
      return
    }
    // Still at rest: begin where the mouse came in, not from the middle.
    if (goal[2] === 0) current.set([x, y], 0)
    goal.set([x, y, 1])
    wipe(x, y, rect.width, rect.height)
    wake()
  }

  /*
   * Where the haze rolls back: the centre as a share of the tile, the radius
   * in pixels. Several at once, so clicks in quick succession each count.
   * The centre drifts along with the mask (`drift` at the click): when it
   * stood still, a cell sometimes slipped between two bands of the ring and
   * a blue speck stayed behind in the haze.
   */
  /* On as long as scrolling is going on (onScroll below); wake() then waits. */
  let scrolling = false

  let returning: { x: number; y: number; drift: number; radius: number }[] = []

  function recall(event: MouseEvent) {
    if (frozen || event.button !== 0) return
    if (event.target instanceof Element && event.target.closest(INTERACTIVE))
      return
    // The end of a text selection is also a click, but not a click on the sky.
    if (!(window.getSelection()?.isCollapsed ?? true)) return
    const rect = canvas.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width
    const y = (event.clientY - rect.top) / rect.height
    if (
      x < 0 ||
      x > 1 ||
      y < 0 ||
      y > 1 ||
      !overTile(event.clientX, event.clientY)
    )
      return
    returning.push({ x, y, drift, radius: 0 })
    recalledAt = performance.now()
    wake()
  }

  /*
   * Advances the rings one frame: what they pass becomes haze again, less and
   * less towards the outside. Only the band of this frame, so what is swept
   * again afterwards stays blue. Returns whether a ring is still on its way.
   */
  function roll(dt: number) {
    if (returning.length === 0) return false
    const rect = canvas.getBoundingClientRect()
    const cellWidth = rect.width / visibleColumns
    const origin = maskOrigin(cellWidth)
    const cellHeight = rect.height / rows
    for (const ring of returning) {
      const from = ring.radius
      const to = Math.min(RETURN_RADIUS, from + RETURN_SPEED * dt)
      ring.radius = to
      const cx = ring.x * rect.width + drift - ring.drift
      const cy = ring.y * rect.height
      // Only the cells within reach of the ring.
      const left = Math.max(0, Math.floor((cx - origin - to) / cellWidth))
      const right = Math.min(
        columns - 1,
        Math.ceil((cx - origin + to) / cellWidth)
      )
      const top = Math.max(0, Math.floor((cy - to) / cellHeight))
      const bottom = Math.min(rows - 1, Math.ceil((cy + to) / cellHeight))
      for (let row = top; row <= bottom; row++) {
        for (let column = left; column <= right; column++) {
          const d = Math.hypot(
            (column + 0.5) * cellWidth + origin - cx,
            (row + 0.5) * cellHeight - cy
          )
          if (d < from || d >= to) continue
          const edge = (d / RETURN_RADIUS - RETURN_CORE) / (1 - RETURN_CORE)
          const t = Math.min(1, Math.max(0, edge))
          wiped[row * columns + column] *= t * t * (3 - 2 * t)
        }
      }
    }
    returning = returning.filter((ring) => ring.radius < RETURN_RADIUS)
    return true
  }

  /* ------------------------------------------------------------ loop */

  let raf = 0
  let lastTick = 0
  let lastDriftTick = 0
  let idle = false
  let visible = true
  let failed = false
  let frozen = false
  /* Has the mesh stood still since the last frame? Then no redraw needed. */
  let settled = false

  /* One spring step; returns whether anything is still moving. */
  function spring(dt: number) {
    let moving = false
    for (let i = 0; i < current.length; i++) {
      const offset = goal[i] - current[i]
      velocity[i] += (SPRING * SPRING * offset - 2 * SPRING * velocity[i]) * dt
      current[i] += velocity[i] * dt
      if (Math.abs(offset) > REST || Math.abs(velocity[i]) > REST) moving = true
    }
    if (!moving) {
      current.set(goal)
      velocity.fill(0)
    }
    return moving
  }

  /*
   * Lets the mask drift along with the clouds for one frame. Returns whether
   * whole cells have shifted, so the mask has to go to the GPU again.
   */
  function shiftMask(dt: number) {
    if (driftSpeed === 0) return false
    const step = driftSpeed * dt
    drift += step
    maskShift += step
    const cellWidth = canvas.getBoundingClientRect().width / visibleColumns
    if (cellWidth <= 0 || maskShift < cellWidth) return false
    const passed = Math.floor(maskShift / cellWidth)
    maskShift -= passed * cellWidth
    // After a long tab pause the whole mask can drift away; only the fraction
    // stays.
    const cells = Math.min(columns, passed)
    for (let row = 0; row < rows; row++) {
      const start = row * columns
      for (const values of [wiped, shown, shownBytes]) {
        values.copyWithin(start + cells, start, start + columns - cells)
        values.fill(0, start, start + cells)
      }
    }
    return true
  }

  /*
   * Lets the haze lift where it was swept, and come back where the ring
   * passed; returns whether that is still going on.
   */
  function clear(dt: number, driftDt: number) {
    const up = 1 - Math.exp(-dt / CLEAR_TIME)
    const back = 1 - Math.exp(-dt / RETURN_TIME)
    let changed = shiftMask(driftDt)
    let clearing = false
    for (let i = 0; i < shown.length; i++) {
      const gap = wiped[i] - shown[i]
      if (gap === 0) continue
      shown[i] =
        Math.abs(gap) < 1 / 512
          ? wiped[i]
          : shown[i] + gap * (gap > 0 ? up : back)
      if (shown[i] !== wiped[i]) clearing = true
      shownBytes[i] = Math.round(shown[i] * 255)
      changed = true
    }
    if (changed) {
      gl?.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        0,
        columns,
        rows,
        gl.RED,
        gl.UNSIGNED_BYTE,
        shownBytes
      )
    }
    return clearing
  }

  function tick(now: number) {
    // At rest also no mask upload or mesh work between the cloud images.
    if (idle && lastTick && now - lastTick < IDLE_FRAME_MS) {
      raf = requestAnimationFrame(tick)
      return
    }
    if (lastTick && !idle) reportFrame(now - lastTick)
    /*
     * reportFrame can pull the emergency brake here, and then applyQuality
     * sets this tile to `frozen` and stops the loop. Without this stop the
     * tail of this frame scheduled the loop again anyway: exactly the tile
     * that triggered the brake kept drawing while all the others stood
     * still.
     */
    if (frozen) return
    // After a tab switch or a stuttering frame no jump: at most 1/30 s.
    const dt = Math.min(lastTick ? (now - lastTick) / 1000 : 1 / 60, 1 / 30)
    // Drift follows real time, also across rest frames and a wake; otherwise
    // the mask falls behind the CSS animation that placeClouds reads out.
    const driftDt = lastDriftTick ? (now - lastDriftTick) / 1000 : dt
    lastTick = now
    lastDriftTick = now
    const moving = spring(dt)
    roll(dt)
    const clearing = clear(dt, driftDt)
    if (moving || !settled) {
      place()
      render()
    } else {
      draw()
    }
    idle = !moving && settled && returning.length === 0 && !clearing
    settled = !moving
    // The loop stays reachable for wake; only the drift draws slower at rest.
    raf = requestAnimationFrame(tick)
  }

  function wake() {
    if (failed || frozen || !visible || scrolling) return
    if (idle || !raf) {
      idle = false
      lastTick = 0
      // A deliberate rest pause is not a stutter; active frames run in again.
      resetFrames()
    }
    if (!raf) raf = requestAnimationFrame(tick)
  }

  function stop() {
    cancelAnimationFrame(raf)
    raf = 0
    lastDriftTick = 0
  }

  function fail() {
    if (failed) return
    failed = true
    stop()
    onFail()
  }

  // Out of view nothing is computed, not even when it is still trailing off.
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? false
    if (visible) wake()
    else stop()
  })
  intersection.observe(canvas)

  const resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(canvas)

  function onContextLost(event: Event) {
    event.preventDefault()
    fail()
  }
  /*
   * During scrolling the sky stands still and runs on again 150 ms after the
   * last step. The canvas sticks in view until the tile is gone, so the
   * IntersectionObserver above does not see it disappear; if it kept
   * drawing, all the glass above would have to blur again every scroll
   * frame, just like the page itself. No sweeping on scroll: under a
   * standing mouse that made the sky shift along. The next mouse movement
   * picks it up again.
   */
  let resumeTimer = 0
  function onScroll(event: Event) {
    // Only a sky that is really drawing now can give the freeze
    // (lib/quality.ts).
    if (!scrolling && raf && !idle && lastTick) {
      watchScrollStart(performance.now() - lastTick, event.timeStamp)
    }
    // A mouse movement or click during scrolling does not wake it either
    // (wake below).
    scrolling = true
    stop()
    window.clearTimeout(resumeTimer)
    resumeTimer = window.setTimeout(() => {
      scrolling = false
      wake()
    }, SCROLL_REST_MS)
  }
  canvas.addEventListener('webglcontextlost', onContextLost)
  window.addEventListener('pointermove', follow, { passive: true })
  window.addEventListener('click', recall)
  window.addEventListener('scroll', onScroll, { passive: true })

  /*
   * Follows the step from lib/quality.ts, also if it drops while this tile
   * is alive. At the lowest it stands still on its last image, without a
   * jump back to the picture underneath; a resize simply draws that image
   * again.
   */
  function applyQuality() {
    const quality = getQuality()
    if (quality >= 3) {
      frozen = true
      stop()
    }
    scale = quality >= 1 ? LOW_RENDER_SCALE : RENDER_SCALE
    gl?.uniform1f(spreadLocation, quality >= 1 ? 0 : WISP_SPREAD)
    resize()
  }
  const unsubscribeQuality = subscribeQuality(applyQuality)

  // A new tile that starts drawing runs in first.
  resetFrames()
  applyQuality()
  if (startAt) follow(startAt)

  return {
    destroy() {
      stop()
      failed = true
      unsubscribeQuality()
      intersection.disconnect()
      resizeObserver.disconnect()
      canvas.removeEventListener('webglcontextlost', onContextLost)
      window.removeEventListener('pointermove', follow)
      window.removeEventListener('click', recall)
      window.removeEventListener('scroll', onScroll)
      window.clearTimeout(resumeTimer)
      gl?.deleteBuffer(vertexBuffer)
      gl?.deleteBuffer(indexBuffer)
      gl?.deleteVertexArray(vao)
      gl?.deleteTexture(maskTexture)
      gl?.deleteTexture(cloudTexture)
      cleanupProgram()
    },
  }
}
