import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useGarage } from '../store/useGarage'
import { TIER_ORDER, TIERS } from '../data/config'
import { anim } from '../director/anim'

const STILL_AFTER = 350 // ms without movement before the picture is sharpened
const PANEL_MS = 700 // a panel opening or closing over the picture counts as movement for this long
const MAX_PIXELS = 3840 * 2160
const WINDOW = 90 // frames per frame-rate reading
const TOO_SLOW = 40 // fps while moving: step down a tier
const NOT_SMOOTH = 48 // fps while moving on the lowest tier: lower its resolution a little
const PLENTY = 57 // fps while moving, several readings in a row: step up
const STILL_MIN = 16 // fps the sharpened still picture has to hold; only haze moves in it
const FRAME = 1000 / 30 // ms per frame under FrameCap
const SCALES = [1, 0.85, 0.75] // resolution steps below the lowest tier

const capped = (ratio, size) => Math.min(ratio, Math.sqrt(MAX_PIXELS / (size.width * size.height)))

/**
 * Sets the render resolution every frame: the tier's own while anything moves,
 * a sharper one once the picture is still. In auto mode it also watches the
 * frame rate during movement and steps the quality tier.
 */
export function Resolution({ tier, auto }) {
  const stepQuality = useGarage((s) => s.stepQuality)
  const watch = useRef(null)
  watch.current ??= {
    position: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    movedAt: 0,
    panels: 0,
    sharp: false,
    canSharpen: true,
    skip: 0,
    frames: 0,
    time: 0,
    fast: 0,
    scale: 0,
  }

  useEffect(() => {
    Object.assign(watch.current, { canSharpen: true, skip: 30, frames: 0, time: 0, fast: 0, scale: 0 })
  }, [tier, auto])

  useFrame(({ camera, gl, size, viewport, setDpr }, delta) => {
    const w = watch.current
    const now = performance.now()
    const { stage, handThrottle: throttled, configOpen, assigning } = useGarage.getState()
    const swapping = stage !== 'ready'
    const moved =
      swapping ||
      w.position.distanceToSquared(camera.position) > 1e-8 ||
      1 - Math.abs(w.quaternion.dot(camera.quaternion)) > 1e-9
    w.position.copy(camera.position)
    w.quaternion.copy(camera.quaternion)
    if (moved) w.movedAt = Math.max(w.movedAt, now)
    const panels = configOpen + 2 * assigning
    if (panels !== w.panels) Object.assign(w, { panels, movedAt: now + PANEL_MS })

    // A sharpened picture fills the graphics chip, and hand readings would crawl.
    const sharp = w.canSharpen && !throttled && !anim.camLocked && now - w.movedAt > STILL_AFTER
    if (sharp !== w.sharp) Object.assign(w, { sharp, skip: 4, frames: 0, time: 0 })

    const device = window.devicePixelRatio || 1
    const moving = capped(Math.min(device, tier.dpr), size) * SCALES[throttled ? Math.max(w.scale, 1) : w.scale]
    const wanted = sharp ? Math.max(moving, capped(Math.min(device * 1.5, tier.still), size)) : moving
    // Canvas may put its own value back when React re-renders it, so compare with the real one.
    if (Math.abs(viewport.dpr - wanted) > 0.001 || Math.abs(gl.getPixelRatio() - wanted) > 0.001) setDpr(wanted)

    // Frame-rate readings. Swaps, loading stalls and hidden tabs say nothing about the tier.
    if (swapping || throttled || delta > 0.4) return
    if (w.skip > 0) {
      w.skip--
      return
    }
    // A still picture at the moving resolution is as good a sample as a moving one.
    w.frames++
    w.time += delta
    if (w.time < 1 || (w.frames < WINDOW && w.time < 3)) return
    const fps = w.frames / w.time
    w.frames = w.time = 0

    if (w.sharp) {
      if (fps < STILL_MIN) w.canSharpen = false
      return
    }
    if (!auto) return
    w.fast = fps > PLENTY ? w.fast + 1 : 0
    if (fps < TOO_SLOW && stepQuality(-1)) return
    if (fps < NOT_SMOOTH && tier === TIERS[TIER_ORDER[0]]) {
      // The last step is visibly soft: only for machines that would stutter without it.
      const last = SCALES.length - (fps < TOO_SLOW ? 1 : 2)
      w.scale = Math.max(w.scale, Math.min(w.scale + 1, last))
    } else if (w.scale > 0 && w.fast >= 4) {
      w.fast = 0
      w.scale--
    } else if (w.scale === 0 && w.fast >= 2) {
      w.fast = 0
      stepQuality(1)
    }
  })

  return null
}

/** Draws the scene at a steady 30 frames a second instead of as fast as it can. */
export function FrameCap() {
  const get = useThree((state) => state.get)

  useEffect(() => {
    let last = performance.now()
    let frame = requestAnimationFrame(function draw(now) {
      frame = requestAnimationFrame(draw)
      // A few ms of slack, or a 60 Hz screen would sometimes wait for a third refresh.
      if (now - last < FRAME - 4) return
      const { advance, clock } = get()
      // Always counted from the clock itself: switching modes resets it, and one
      // step backwards in time would blow up everything that eases by `delta`.
      const time = clock.elapsedTime + (now - last) / 1000
      last = now
      advance(time)
    })
    return () => cancelAnimationFrame(frame)
  }, [get])

  return null
}
