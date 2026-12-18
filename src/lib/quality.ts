/*
 * How heavily the site may draw, per visit. Starts at full and drops a step
 * when the living sky does not manage the smoothness it should
 * (reportFrame). No reading out specs: they say little about how smoothly
 * it really runs, and browsers deliberately return them vaguely to counter
 * fingerprinting.
 *
 *   0  everything on
 *   1  sky at lower resolution, without wisps
 *   2  also no blur behind the glass (src/index.css)
 *   3  living sky stands still; tiles that were not alive yet keep their image
 *
 * The step stays for the tab (sessionStorage), so not every tile and every
 * page has to discover it again.
 */

export type Quality = 0 | 1 | 2 | 3

const KEY = 'portfolio-quality'

let level: Quality | null = null
const listeners = new Set<() => void>()

export function getQuality(): Quality {
  if (level === null) {
    level = 0
    try {
      const stored = Number(sessionStorage.getItem(KEY))
      if (stored === 1 || stored === 2 || stored === 3) {
        level = stored
        tell(`trede ${stored}, bewaard van eerder in dit tabblad`)
      }
    } catch {
      // No storage (private window, blocked): measure again per page then.
    }
  }
  return level
}

/**
 * Puts a step kept from earlier in this tab on <html> before React renders,
 * so a reload does not paint the glass with blur first and drop it later.
 */
export function restoreQuality() {
  const stored = getQuality()
  if (stored > 0) document.documentElement.dataset.quality = String(stored)
}

export function subscribeQuality(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Why a step drops, for the debug output: the rule and what it measured. */
export type Reason = { regel: string } & Record<string, unknown>

/** Drops to `to`, never back up: a slow machine does not get faster. */
export function lowerQuality(to: Quality, reason?: Reason) {
  const from = getQuality()
  if (to <= from) return
  level = to
  document.documentElement.dataset.quality = String(to)
  try {
    sessionStorage.setItem(KEY, String(to))
  } catch {
    // See getQuality.
  }
  tell(`trede ${from} → ${to}`, reason)
  for (const listener of listeners) listener()
}

/*
 * Debug output: which rule made the step drop and with which measurement.
 * Also on the live site, because that is exactly where, and on real
 * devices, you want to see it. Turn on with
 * localStorage.setItem("portfolio-quality-debug", "1") in the console. Only
 * called on a step or a first freeze, never per frame, so reading the
 * storage costs nothing noticeable.
 */
const DEBUG_KEY = 'portfolio-quality-debug'

function tell(message: string, details?: Reason) {
  try {
    if (localStorage.getItem(DEBUG_KEY) !== '1') return
  } catch {
    return
  }
  if (details) console.info(`[quality] ${message}`, details)
  else console.info(`[quality] ${message}`)
}

/*
 * A frame is late above LATE ms, below 25 fps. No stricter: a browser that
 * economically draws at 30 fps runs evenly and meets that, and lowering the
 * quality does not help there. Overload stutters instead: single frames of
 * 50 ms and more.
 */
const LATE = 40
/* Longer than this is not a stutter but a tab switch or a pause. */
const PAUSE = 250
/* This many frames per verdict, and this share late to drop a step. */
const WINDOW = 45
const LATE_SHARE = 0.3
/* The first frames after a start or a step do not count: shader, upload. */
const WARMUP = 8

let seen = 0
let late = 0
let warmup = WARMUP

/** Run in again, for example when a new tile starts drawing. */
export function resetFrames() {
  seen = 0
  late = 0
  warmup = WARMUP
}

/*
 * When a scroll begins while the sky is alive, the browser can freeze
 * completely for a moment: measured 250 ms on a large screen with glass
 * above it, regardless of resolution or blur radius. reportFrame does not
 * see that, because the sky does not draw while scrolling. The freeze often
 * falls before the scroll event already, so the time since the last sky
 * frame counts too, and then the first two frames; normally that takes
 * 15 to 35 ms. Only the glass without blur helped: step 2.
 *
 * Only at the second freeze within FREEZE_WINDOW: one single stutter
 * (memory cleanup, a cold start) would otherwise put fast laptops on glass
 * without blur for the rest of the visit. A machine that really cannot
 * handle it freezes at every scroll start and so still drops.
 */
const FREEZE = 150
const FREEZE_WINDOW = 30_000

/*
 * Every tile reports the same scroll event; that is one scroll start, not
 * three. The event's timeStamp is also the window's clock: the measurement
 * after the event only comes in later, and must not shift the distance
 * between two starts. A start counts at most once, even if its measurement
 * after the event only comes in when a later start has already been counted.
 */
let scrollStamp = Number.NaN
const counted = new Set<number>()
let firstFreeze: { stamp: number; fase: string; ms: number } | null = null

/*
 * A hidden tab draws no frames; that pause is not a freeze. A measurement
 * that spans a hiding, before or after the event, therefore does not count.
 * Listen from load on: a switch before the first scroll counts too.
 */
let hiddenAt = Number.NEGATIVE_INFINITY
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = performance.now()
  })
}

/**
 * Call at the first scroll step while the sky is drawing, with the
 * timeStamp of the scroll event.
 */
export function watchScrollStart(sinceLastFrame: number, stamp: number) {
  if (getQuality() >= 2 || document.hidden) return
  const fresh = stamp !== scrollStamp
  scrollStamp = stamp
  const lastFrame = performance.now() - sinceLastFrame
  if (sinceLastFrame > FREEZE && hiddenAt < lastFrame) {
    countFreeze(stamp, 'voor het scroll-event', sinceLastFrame)
  }
  if (!fresh) return
  const start = performance.now()
  requestAnimationFrame(() =>
    requestAnimationFrame((now) => {
      const ms = now - start
      if (ms > FREEZE && !document.hidden && hiddenAt < start) {
        countFreeze(stamp, 'na het scroll-event', ms)
      }
    })
  )
}

function countFreeze(stamp: number, fase: string, ms: number) {
  if (counted.has(stamp) || getQuality() >= 2) return
  counted.add(stamp)
  // Only the last few starts can still get a late result.
  if (counted.size > 8) counted.delete(counted.values().next().value as number)
  const ms0 = Math.round(ms)
  if (firstFreeze && Math.abs(stamp - firstFreeze.stamp) <= FREEZE_WINDOW) {
    lowerQuality(2, {
      regel: 'bevriezing bij scrollstart, twee keer',
      eerste: `${firstFreeze.ms} ms ${firstFreeze.fase}`,
      tweede: `${ms0} ms ${fase}`,
      ertussen: `${Math.round(Math.abs(stamp - firstFreeze.stamp))} ms`,
      grens: `${FREEZE} ms, twee keer binnen ${FREEZE_WINDOW / 1000} s`,
    })
    firstFreeze = null
    return
  }
  // A late result from well before the first freeze opens no new window.
  if (firstFreeze && stamp < firstFreeze.stamp) return
  firstFreeze = { stamp, fase, ms: ms0 }
  tell('eerste bevriezing bij scrollstart, trede blijft', {
    regel: 'bevriezing bij scrollstart',
    gemeten: `${ms0} ms ${fase}`,
    grens: `${FREEZE} ms`,
  })
}

/** One frame of a running animation, as time since the previous one. */
export function reportFrame(ms: number) {
  if (getQuality() >= 3 || ms > PAUSE) return
  if (warmup > 0) {
    warmup--
    return
  }
  seen++
  if (ms > LATE) late++
  if (seen < WINDOW) return
  const share = late / seen
  const reason: Reason = {
    regel: 'te veel trage frames',
    traag: `${late} van ${seen} frames boven ${LATE} ms`,
    aandeel: `${Math.round(share * 100)}%, grens ${LATE_SHARE * 100}%`,
  }
  resetFrames()
  if (share > LATE_SHARE) lowerQuality((getQuality() + 1) as Quality, reason)
}
