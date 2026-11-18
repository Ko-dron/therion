import gsap from 'gsap'
import { useGLTF } from '@react-three/drei'
import { useGarage } from '../store/useGarage'
import { CARS, CAR_BY_ID } from '../data/cars'
import { FILM, VIEWS } from '../data/config'
import { audio } from '../audio/audio'
import { anim, BAY_Z, EYE_RADIUS, fitScale, nearestAngle, syncCamFromRig } from './anim'

/**
 * The reveal director. It watches the store and turns state changes into
 * GSAP timelines over `anim`, cueing sound along the way.
 */
let timeline = null // the running reveal / swap, if any
let cameraTween = null

const store = () => useGarage.getState()
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const stageCollection = () => CAR_BY_ID[store().stageId].collection

/**
 * Cars on stage whose model is loaded, built and has its shaders compiled
 * (reported by <Car>). The door stays shut until the next car is one of them,
 * so it never pops in late or stalls the frame as it rolls out.
 */
const readyCars = new Set()
let resumeWhenReady = null

export function carReady(id) {
  readyCars.add(id)
  if (resumeWhenReady && store().stageId === id) resumeWhenReady()
}

export function carGone(id) {
  readyCars.delete(id)
}

function holdForCar(tl) {
  if (readyCars.has(store().stageId)) return
  tl.pause()
  // Only say so if the wait is long enough to notice.
  const notice = setTimeout(() => useGarage.setState({ loading: true }), 300)
  resumeWhenReady = () => {
    resumeWhenReady = null
    clearTimeout(notice)
    useGarage.setState({ loading: false })
    tl.resume()
  }
}

/** Door up → engine start → car rolls out → camera sweeps to the hero view. */
const FIRST_ENTRANCE = { door: 2.6, engine: 2.0, roll: 3.4, drive: 3.4 }
const CAR_CHANGE = { door: 1.7, engine: 1.0, roll: 2.0, drive: 2.8 }

function rollOut(tl, at, pace = FIRST_ENTRANCE) {
  tl.call(() => holdForCar(tl), null, at)
  at += 0.05

  tl.call(() => audio.door(pace.door), null, at)
  tl.to(anim, { door: 1, duration: pace.door, ease: 'power1.inOut' }, at)

  tl.call(() => audio.engineStart(stageCollection()), null, at + pace.engine)
  tl.to(anim, { flare: 1, duration: 0.12, ease: 'power2.out' }, at + pace.engine + 0.75)
  tl.to(anim, { flare: 0, duration: 0.9, ease: 'power2.out' }, at + pace.engine + 0.9)
  tl.call(() => gsap.to(anim, { headlights: store().headlights ? 1 : 0, duration: 0.25 }), null, at + pace.engine + 0.8)

  tl.to(anim, { carZ: 0, duration: pace.drive, ease: 'power2.out' }, at + pace.roll)
  tl.to(anim.cam, { ...cameraTarget('hero'), duration: pace.drive + 0.2, ease: 'power2.inOut' }, at + pace.roll + 0.2)
}

function cameraTarget(view) {
  const { theta, phi, radius, tx, ty, tz, fov } = VIEWS[view]
  return { theta, phi, radius, tx, ty, tz, fov }
}

function begin() {
  cameraTween?.kill()
  store().setStage('moving')
  anim.camLocked = true
  timeline = gsap.timeline({ onComplete: settle })
  if (reducedMotion()) timeline.timeScale(2)
  return timeline
}

function settle() {
  timeline = null
  // After the first reveal the landing film takes the camera, driven by scroll.
  if (store().film === 'pending') {
    useGarage.setState({ film: 'playing', view: 'hero', stage: 'ready', uiReady: true })
    return
  }
  anim.camLocked = false
  anim.lastInput = performance.now()
  useGarage.setState({ view: 'hero' })
  store().setStage('ready')
  // The visitor may have picked another car while this one was rolling out.
  if (store().selectedId !== store().stageId) swap()
  else preloadNeighbours()
}

/** First entrance: the garage wakes up from dark. */
function reveal() {
  Object.assign(anim, { lights: 0, strips: 0, door: 0, carZ: BAY_Z, headlights: 0, flare: 0 })
  Object.assign(anim.cam, { theta: 0, phi: 1.56, radius: 12, tx: 0, ty: 2, tz: -2, fov: 42 })

  const tl = begin()
  tl.call(() => audio.lights(2.0, 6), null, 0.4)
  tl.to(anim, { lights: 1, duration: 2.0, ease: 'none' }, 0.4)
  tl.to(anim, { strips: 1, duration: 1.5, ease: 'power2.out' }, 1.5)
  // Push in low toward the door while it opens.
  tl.to(anim.cam, { radius: 7.8, phi: 1.53, ty: 0.6, tz: 0, fov: 34, duration: 4.2, ease: 'power2.inOut' }, 1.0)
  rollOut(tl, 2.6)
}

/** Car change: reverse into the bay, door down, new car out. */
function swap() {
  syncCamFromRig()
  const tl = begin()

  const watch = { theta: 0.3, phi: 1.46, radius: 8.6, tx: 0, ty: 0.7, tz: -1, fov: 33 }
  watch.theta = nearestAngle(watch.theta, anim.cam.theta)
  tl.to(anim.cam, { ...watch, duration: 1.2, ease: 'power2.inOut' }, 0)
  // Unwind any full turns so the sweep back to the hero view takes the short way.
  tl.set(anim.cam, { theta: 0.3 }, 1.25)

  tl.to(anim, { carZ: BAY_Z, duration: 1.8, ease: 'power2.in' }, 0.1)
  tl.call(() => gsap.to(anim, { headlights: 0, duration: 0.3 }), null, 1.5)
  tl.call(
    () => {
      audio.engineStop()
      audio.door(1)
    },
    null,
    1.8,
  )
  tl.to(anim, { door: 0, duration: 1, ease: 'power2.in' }, 1.8)

  // Door is shut: swap the car (and with it the garage's light theme) unseen.
  tl.call(() => store().setStageCar(store().selectedId), null, 2.85)
  rollOut(tl, 3, CAR_CHANGE)
}

function fly(target, duration) {
  cameraTween?.kill()
  syncCamFromRig()
  anim.camLocked = true
  cameraTween = gsap.to(anim.cam, {
    ...target,
    theta: nearestAngle(target.theta, anim.cam.theta),
    duration: reducedMotion() ? 0.5 : duration,
    ease: 'power2.inOut',
    onComplete: () => {
      anim.camLocked = false
      anim.lastInput = performance.now()
    },
  })
}

function flyTo(view) {
  if (store().stage !== 'ready' || store().interior || !VIEWS[view]) return
  fly(cameraTarget(view), 1.3)
}

/** Into the driver's seat, looking down the bonnet; or back out to the hero view. */
function setInterior(inside) {
  gsap.to(anim, { cabin: inside ? 1 : 0, duration: inside ? 1.2 : 0.4, delay: inside ? 0.9 : 0 })
  if (store().stage !== 'ready') return
  if (!inside) return fly(cameraTarget('hero'), 1.8)
  const { x, y, z } = anim.seat
  fly({ theta: Math.PI, phi: 1.5, radius: EYE_RADIUS / fitScale(), tx: x, ty: y, tz: z, fov: 72 }, 2)
}

const smoothstep = (t) => t * t * (3 - 2 * t)

/**
 * The landing film's camera at a scroll position (0..1): eased between the
 * FILM shots, holding briefly on each so its caption can be read.
 */
export function filmCamera(progress) {
  if (store().film !== 'playing') return
  const shots = FILM.shots
  let next = shots.findIndex((shot) => shot.at >= progress)
  if (next <= 0) next = next === 0 ? 1 : shots.length - 1
  const from = shots[next - 1]
  const to = shots[next]
  const t = Math.min(Math.max((progress - from.at) / (to.at - from.at), 0), 1)
  const hold = FILM.hold
  const eased = smoothstep(Math.min(Math.max((t - hold) / (1 - 2 * hold), 0), 1))
  // The shot's own keys: GSAP keeps bookkeeping on anim.cam that must not be touched.
  for (const key of Object.keys(from.cam)) anim.cam[key] = from.cam[key] + (to.cam[key] - from.cam[key]) * eased

  // Phones pull the camera back (fitScale); keep it under the ceiling and inside the side walls.
  const { cam } = anim
  const fit = fitScale()
  const up = Math.cos(cam.phi)
  if (up > 0) cam.radius = Math.min(cam.radius, (FILM_CEILING - cam.ty) / (fit * up))
  const across = Math.sin(cam.phi) * Math.abs(Math.sin(cam.theta))
  if (across > 0) cam.radius = Math.min(cam.radius, (FILM_REACH - Math.abs(cam.tx)) / (fit * across))
}
const FILM_CEILING = 4.6 // highest camera point in the film (the ceiling panels hang at ~5 m)
const FILM_REACH = 14.5 // furthest sideways from the centre line (the side walls are 16 m out)

/** Fetch and decode a car's model ahead of time (cached; repeat calls are free). */
const preloaded = new Set()
export function preloadCar(id) {
  if (preloaded.has(id) || !CAR_BY_ID[id]) return
  preloaded.add(id)
  useGLTF.preload(CAR_BY_ID[id].glb, DRACO_PATH)
}

/**
 * Once a car is settled, quietly fetch its neighbours in the list, the cars
 * the visitor is most likely to pick next. Only a few at a time: every model
 * kept in memory costs tens of megabytes once decoded.
 */
let idleHandle = null
function preloadNeighbours() {
  const { selectedId, browse } = store()
  const list = CARS.filter((car) => car.collection === browse)
  const index = list.findIndex((car) => car.id === selectedId)
  const next = index < 0 ? list.slice(0, 2) : [list[index + 1], list[index - 1]]
  const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 1500))
  ;(window.cancelIdleCallback ?? clearTimeout)(idleHandle)
  idleHandle = idle(() => next.forEach((car) => car && preloadCar(car.id)), { timeout: 4000 })
}

/** Start listening to the store. Returns a cleanup function. */
export function initDirector() {
  const unsubscribe = useGarage.subscribe((state, previous) => {
    if (state.entered && !previous.entered) {
      audio.ambient()
      reveal()
    }
    if (state.selectedId !== previous.selectedId) {
      preloadCar(state.selectedId)
      // Mid-swap selections are picked up when the door shuts, or by settle().
      if (state.entered && !timeline) swap()
    }
    // A new collection tab: fetch the first cars in it while the visitor reads the list.
    if (state.browse !== previous.browse && state.stage === 'ready') preloadNeighbours()
    // After the swap check: leaving the cabin by picking another car must not start a flight.
    if (state.interior !== previous.interior) setInterior(state.interior)
    // Film over (finished or skipped): settle on the hero view and hand the camera back.
    if (state.film === 'done' && previous.film === 'playing') fly(cameraTarget('hero'), 2.2)
    if (state.viewNonce !== previous.viewNonce) flyTo(state.view)
    if (state.headlights !== previous.headlights && state.stage === 'ready') {
      gsap.to(anim, { headlights: state.headlights ? 1 : 0, duration: 0.25 })
    }
    if (state.muted !== previous.muted) audio.setMuted(state.muted)
  })

  return () => {
    unsubscribe()
    timeline?.kill()
    timeline = null
    resumeWhenReady = null
    ;(window.cancelIdleCallback ?? clearTimeout)(idleHandle)
    cameraTween?.kill()
    cameraTween = null
  }
}

export const DRACO_PATH = `${import.meta.env.BASE_URL}draco/`
