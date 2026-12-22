/**
 * Turns hand readings into signs. Pure logic, no camera and no store, so it
 * can be tested with recorded hand positions. What a sign does is decided
 * elsewhere (see gestures.js and control.js).
 *
 * A reading is { points, gesture, score, aspect }: MediaPipe's 21 hand points
 * (0..1 of the camera picture), its best guess at the sign, and the picture's
 * width / height. Distances below are in picture heights, mirrored so that the
 * visitor's right is the screen's right.
 */
export const HOLD_MS = {
  peace: 500,
  pointUp: 700,
  pointLeft: 600,
  pointRight: 600,
  pointDown: 600,
  thumbUp: 600,
  thumbDown: 600,
  three: 600,
  rock: 600,
  callMe: 600,
  pinky: 600,
  ell: 700,
}

/** Signs MediaPipe names itself. The rest are read from which fingers are stretched out. */
const LABELS = {
  Closed_Fist: 'fist',
  Open_Palm: 'palm',
  Victory: 'peace',
  Pointing_Up: 'pointUp',
  Thumb_Up: 'thumbUp',
  Thumb_Down: 'thumbDown',
  ILoveYou: 'rock',
}
const MIN_SCORE = 0.5
const CONFIRM_MS = 60 // a new pose has to last this long to count
const LOST_MS = 400 // how long a pose survives unclear readings
const COOLDOWN_MS = 800 // pause after every action
const PINCH_ON = 0.28 // thumb to index tip, in palm lengths
const PINCH_OFF = 0.45
const FINGER_OUT = 1.12 // fingertip to wrist, compared with its middle joint to wrist
const FINGER_IN = 1
const THUMB_OUT = 0.6 // thumb tip to index knuckle, in palm lengths
const THUMB_WIDE = 0.8 // the L shape needs a clearly spread thumb: many people point with a loose one
const L_ANGLE = 60 // degrees between thumb and index finger; a wide peace sign can pass for less
const SWIPE_MS = 500 // plus the time between two readings
const SWIPE_DISTANCE = 0.28
const REST_MS = 250 // an open hand has to rest this long before a swipe counts
const REST_DISTANCE = 0.06
const LEAVING = 0.92 // wrist this low in the picture (0..1): the hand is on its way out
const ZOOM_DELAY_MS = 150

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
/** Degrees between the directions a → b and c → d. */
const angle = (a, b, c, d) => {
  const turn = Math.abs(Math.atan2(b.y - a.y, b.x - a.x) - Math.atan2(d.y - c.y, d.x - c.x)) * (180 / Math.PI)
  return Math.min(turn, 360 - turn)
}
const FINGERS = [[8, 6], [12, 10], [16, 14], [20, 18]] // tip, middle joint

/** Signs told apart by which fingers are out. Null when any finger is unclear. */
function readFingers(p, reach, palm) {
  if (reach.some((r) => r > FINGER_IN && r < FINGER_OUT)) return null
  const out = reach.map((r) => (r >= FINGER_OUT ? 1 : 0)).join('')
  const thumb = distance(p[4], p[5]) / palm
  switch (out) {
    case '1000': {
      const x = p[8].x - p[5].x
      const y = p[8].y - p[5].y
      if (Math.abs(x) > 1.3 * Math.abs(y)) return x > 0 ? 'pointRight' : 'pointLeft'
      if (Math.abs(y) < 1.3 * Math.abs(x)) return null
      if (y > 0) return 'pointDown'
      if (thumb < THUMB_WIDE) return 'pointUp'
      return angle(p[2], p[4], p[5], p[8]) > L_ANGLE ? 'ell' : null
    }
    case '1100':
      return 'peace'
    case '1110':
      return 'three'
    case '1001':
      return 'rock'
    case '0001':
      return thumb > THUMB_OUT ? 'callMe' : 'pinky'
    default:
      return null
  }
}

function readPose(p, { gesture, score }, current) {
  const palm = distance(p[0], p[9]) || 1e-6
  const pinch = distance(p[4], p[8]) / palm
  // In a fist the thumb also rests by the index finger, but that finger is folded.
  const indexOut = distance(p[8], p[5]) / palm > 0.45
  if (indexOut && pinch < (current === 'pinch' ? PINCH_OFF : PINCH_ON)) return 'pinch'
  const reach = FINGERS.map(([tip, joint]) => distance(p[tip], p[0]) / (distance(p[joint], p[0]) || 1e-6))
  // Clear finger shapes first: MediaPipe calls some of them by the nearest name it knows.
  const shape = readFingers(p, reach, palm)
  if (shape) return shape
  if (score >= MIN_SCORE && LABELS[gesture]) return LABELS[gesture]
  // Fast movement blurs the picture and the label drops out; the finger shape
  // still tells an open hand or a fist.
  if (reach.every((r) => r > FINGER_OUT)) return 'palm'
  if (current === 'fist' && reach.every((r) => r < FINGER_IN)) return 'fist'
  return null
}

export function createSignals() {
  let pose, since, seenAt, misses, candidate, candidateSince, last, trail, rested, fired
  let quietUntil = 0
  let readAt = 0
  let gap = 0 // ms between readings, smoothed

  function setPose(next, t) {
    pose = next
    since = t
    last = null
    trail = []
    rested = false
    fired = false
  }
  function reset() {
    setPose(null, 0)
    candidate = null
    seenAt = candidateSince = misses = 0
  }
  reset()

  /**
   * Feed one reading (null: no hand). Returns { pose, sign, move }: the pose
   * being shown, the sign that was just completed, and how far a grabbing hand
   * moved ({ x, y } with y up).
   */
  function update(reading, t) {
    const out = { pose: null, sign: null, move: null }
    gap += (Math.min(t - readAt, 500) - gap) * 0.3
    readAt = t
    const p = reading?.points.map(({ x, y }) => ({ x: (1 - x) * reading.aspect, y }))
    const raw = p ? readPose(p, reading, pose) : null

    if (raw && raw === pose) {
      seenAt = t
      candidate = null
    } else if (raw) {
      if (candidate !== raw) {
        candidate = raw
        candidateSince = t
      } else if (t - candidateSince >= CONFIRM_MS) {
        setPose(raw, t)
        seenAt = t
        candidate = null
      }
    } else {
      candidate = null
    }
    misses = raw && raw === pose ? 0 : misses + 1
    // At a few readings a second, one blurred reading alone may outlast LOST_MS.
    if (pose && misses > 1 && t - seenAt > LOST_MS) setPose(null, t)
    out.pose = pose
    // Only a clear reading of the current pose may move anything.
    if (!pose || raw !== pose) {
      last = null
      return out
    }

    if (pose === 'pinch' || pose === 'fist') {
      const at = pose === 'pinch' ? { x: (p[4].x + p[8].x) / 2, y: (p[4].y + p[8].y) / 2 } : { x: p[9].x, y: p[9].y }
      if (last) {
        // Steady hands shake a little: small steps are smoothed hard, big ones hardly.
        const follow = Math.min(1, 0.25 + distance(at, last) * 25)
        const next = { x: last.x + (at.x - last.x) * follow, y: last.y + (at.y - last.y) * follow }
        // A closing hand sinks a little before the fist is steady.
        if (pose === 'pinch' || t - since > ZOOM_DELAY_MS) out.move = { x: next.x - last.x, y: last.y - next.y }
        last = next
      } else last = at
      return out
    }

    if (pose === 'palm') {
      const { x, y } = p[9]
      trail.push({ t, x, y })
      while (trail.length && t - trail[0].t > SWIPE_MS + gap) trail.shift()
      if (!rested) {
        // Counted in time, not readings: slow machines manage only a few a second.
        const from = trail.findLastIndex((point) => t - point.t >= REST_MS)
        const rest = trail.slice(Math.max(from, 0))
        const spread = (axis) => Math.max(...rest.map((point) => point[axis])) - Math.min(...rest.map((point) => point[axis]))
        if (from >= 0 && t >= quietUntil && spread('x') < REST_DISTANCE && spread('y') < REST_DISTANCE) {
          rested = true
          trail = trail.slice(-1)
        }
        return out
      }
      for (const start of trail) {
        const dx = x - start.x
        const dy = y - start.y
        const across = Math.abs(dx) >= SWIPE_DISTANCE && Math.abs(dx) > 1.8 * Math.abs(dy)
        const along = Math.abs(dy) >= SWIPE_DISTANCE && Math.abs(dy) > 1.8 * Math.abs(dx)
        if (!across && !along) continue
        // A hand that sinks out of the picture is being put away, not swiped down.
        const leaving = along && dy > 0 && p[0].y > LEAVING
        if (!leaving) out.sign = across ? (dx > 0 ? 'swipeRight' : 'swipeLeft') : dy > 0 ? 'swipeDown' : 'swipeUp'
        quietUntil = t + COOLDOWN_MS
        // The hand travels back after a swipe: it has to rest again first.
        rested = false
        trail = []
        break
      }
      return out
    }

    if (!fired && t - Math.max(since, quietUntil) >= HOLD_MS[pose]) {
      fired = true
      quietUntil = t + COOLDOWN_MS
      out.sign = pose
    }
    return out
  }

  return { update, reset }
}
