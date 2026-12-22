import * as THREE from 'three'

/**
 * Shared animation state. GSAP timelines write to it, the scene reads it
 * every frame. It is a plain mutable object on purpose: animating it never
 * re-renders React.
 */
export const BAY_Z = -15 // where a car waits behind the door
export const DOOR_Z = -9 // the garage door plane
export const EYE_RADIUS = 0.05 // interior view: the camera orbits this close to the eye point

export const anim = {
  lights: 0, // 0..1 ceiling panels switching on, ring by ring
  strips: 0, // 0..1 accent strips tracing from the door to the turntable
  door: 0, // 0 closed .. 1 open
  carZ: BAY_Z, // car position along the bay → turntable path
  headlights: 0,
  flare: 0, // ignition flash
  cabin: 0, // 0..1 cabin lights, up while the visitor sits inside
  seat: new THREE.Vector3(0.37, 1.05, -0.1), // driver's eye point; set by the car on stage

  camLocked: true, // true: the director owns the camera; false: orbit controls do
  lastInput: 0, // ms timestamp of the last camera interaction (for auto-rotate)
  // Hand-control movement waiting to be eased into the camera; `gap` is the time between readings (s).
  hand: { turn: 0, tilt: 0, zoom: 0, gap: 0.1 },
  cam: { theta: 0, phi: 1.56, radius: 12, tx: 0, ty: 2, tz: -2, fov: 42 },
}

/** Live colours the scene lerps toward when the collection changes. */
export const palette = {
  light: new THREE.Color('#DDE8FF'),
  accent: new THREE.Color('#FF2B2B'),
}

/** Filled in by <CameraRig> so the director can read the real camera. */
export const rig = { camera: null, controls: null, aspect: 16 / 9 }

/** Pull the camera back on narrow / portrait screens so the car still fits. */
export function fitScale() {
  return rig.aspect < 1.25 ? Math.min(1.25 / rig.aspect, 2.1) : 1
}

export function camPosition(cam, out) {
  const radius = cam.radius * fitScale()
  const sinPhi = Math.sin(cam.phi)
  return out.set(
    cam.tx + radius * sinPhi * Math.sin(cam.theta),
    cam.ty + radius * Math.cos(cam.phi),
    cam.tz + radius * sinPhi * Math.cos(cam.theta),
  )
}

const offset = new THREE.Vector3()
const spherical = new THREE.Spherical()

/** Copy the real camera into anim.cam, so a tween can start from where the visitor left it. */
export function syncCamFromRig() {
  const { camera, controls } = rig
  if (!camera || !controls) return
  spherical.setFromVector3(offset.copy(camera.position).sub(controls.target))
  Object.assign(anim.cam, {
    theta: spherical.theta,
    phi: spherical.phi,
    radius: spherical.radius / fitScale(),
    tx: controls.target.x,
    ty: controls.target.y,
    tz: controls.target.z,
    fov: camera.fov,
  })
}

/** The angle equivalent to `target` that is closest to `current` (shortest way round). */
export function nearestAngle(target, current) {
  const turn = Math.PI * 2
  return current + ((((target - current + Math.PI) % turn) + turn) % turn) - Math.PI
}
