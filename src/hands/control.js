import { useGarage } from '../store/useGarage'
import { CARS, CAR_BY_ID } from '../data/cars'
import { FINISHES, PARTS, TIER_ORDER, VIEWS } from '../data/config'
import { COLLECTION_ORDER, THEMES } from '../data/themes'
import { audio } from '../audio/audio'
import { anim } from '../director/anim'
import { ACTIONS, FINISH_ORDER, paintsFor, partsFor } from './gestures'
import { createSignals } from './signals'
import { startTracking } from './tracker'

const TURN = 4.2 // radians per picture height of hand movement
const TILT = 2.4
const ZOOM = 2.6
const SLOW_READING = 120 // ms
const VIEW_ORDER = Object.keys(VIEWS)

/** The entry `step` places after `current`, wrapping around at both ends. */
const cycle = (list, current, step = 1) => list[(list.indexOf(current) + step + list.length) % list.length]

/** Carry out an action through the same store actions the buttons use. Returns what to tell the visitor. */
export function perform(action) {
  const s = useGarage.getState()
  const car = CAR_BY_ID[s.stageId]
  const config = s.configs[s.stageId]
  const { view, part } = ACTIONS[action] ?? {}

  if (view) {
    if (s.interior && view === 'hero') s.setInterior(false)
    else if (s.interior) return 'Step out first'
    else s.setView(view)
    return `${VIEWS[view].label} view`
  }
  if (part) {
    if (!partsFor(car).includes(part)) return `No ${PARTS[part].label.toLowerCase()} options on this car`
    const option = cycle(Object.keys(PARTS[part].options), config[part])
    s.choosePart(part, option)
    return `${PARTS[part].label}: ${PARTS[part].options[option].label}`
  }

  switch (action) {
    case 'nextView':
    case 'previousView': {
      if (s.interior) return null
      const next = cycle(VIEW_ORDER, s.view, action === 'nextView' ? 1 : -1)
      s.setView(next)
      return `${VIEWS[next].label} view`
    }
    case 'nextCar':
    case 'previousCar': {
      const list = CARS.filter((other) => other.collection === car.collection)
      const next = cycle(list, car, action === 'nextCar' ? 1 : -1)
      if (next === car) return null
      s.selectCar(next.id)
      return `${next.brand} ${next.model}`
    }
    case 'nextCollection': {
      const collection = cycle(COLLECTION_ORDER, car.collection)
      s.selectCar(CARS.find((other) => other.collection === collection).id)
      return THEMES[collection].label
    }
    case 'enter':
    case 'exit':
    case 'toggleInterior': {
      const inside = action === 'toggleInterior' ? !s.interior : action === 'enter'
      if (inside === s.interior) return null
      if (inside && car.rig.interior === false) return 'This car has no cabin view'
      s.setInterior(inside)
      return inside ? 'Stepping inside' : 'Stepping out'
    }
    case 'configurator':
      if (s.interior) return 'Step out first'
      s.setConfigOpen(!s.configOpen)
      return s.configOpen ? 'Configure closed' : 'Configure open'
    case 'nextPaint':
    case 'previousPaint': {
      const paints = paintsFor(car)
      const current = paints.find((paint) => paint.hex.toLowerCase() === config.paint.toLowerCase())
      const next = cycle(paints, current, action === 'nextPaint' ? 1 : -1)
      s.setPaint(next.hex)
      return `Paint: ${next.name}`
    }
    case 'nextFinish': {
      const next = cycle(FINISH_ORDER, config.finish)
      s.setFinish(next)
      return `Finish: ${FINISHES[next].label}`
    }
    case 'headlights':
      s.toggleHeadlights()
      return s.headlights ? 'Headlights off' : 'Headlights on'
    case 'mute':
      s.toggleMute()
      return s.muted ? 'Sound on' : 'Sound off'
    case 'handsOff':
      s.setHands(false)
      return null
    default:
      return null
  }
}

/** Camera on, signals live. Returns a function that switches everything off. */
export function startHandControl({ onStream, onHand }) {
  const signals = createSignals()
  let slow = 0 // slow readings in a row
  let lastAt = 0
  const set = (state) => useGarage.setState(state)
  const letGo = () => {
    anim.hand.turn = anim.hand.tilt = anim.hand.zoom = 0
  }
  set({ handStatus: 'loading', handError: null, handPose: null, handNote: null })

  const stop = startTracking({
    onStream,
    // Readings queue behind the 3D frames on the graphics chip. A chip that is
    // flat out makes them take half a second, so there the garage draws a
    // steady 30 frames a second and leaves room (see FrameCap).
    onReady: () => set({ handStatus: 'on', handThrottle: useGarage.getState().quality === TIER_ORDER[0] }),
    onError: (handError) => {
      letGo()
      set({ handStatus: 'error', handError, handPose: null, handThrottle: false })
    },
    onHand: (hand, time, took) => {
      onHand(hand)
      anim.hand.gap += (Math.min((time - lastAt) / 1000, 0.3) - anim.hand.gap) * 0.3
      lastAt = time
      const s = useGarage.getState()
      slow = took > SLOW_READING ? slow + 1 : 0
      if (slow >= 5 && !s.handThrottle) set({ handThrottle: true })
      // Nothing to steer while a car is changing.
      if ((s.stage !== 'ready' || s.film !== 'done') && !s.assigning) {
        signals.reset()
        if (s.handPose) set({ handPose: null })
        return
      }
      const { pose, sign, move } = signals.update(hand, time)
      if (pose !== s.handPose) set({ handPose: pose })
      // While signs are being assigned they only light up their row.
      if (s.assigning) {
        if (sign) set({ handSign: { sign, id: time } })
        return
      }
      if (move && s.bindings[pose] === 'rotate') {
        anim.hand.turn += move.x * TURN
        anim.hand.tilt -= move.y * TILT
      } else if (move && s.bindings[pose] === 'zoom') {
        anim.hand.zoom += move.y * ZOOM
      }
      if (sign) {
        const note = perform(s.bindings[sign])
        if (note) {
          audio.tick()
          set({ handNote: { text: note, id: time } })
        }
      }
    },
  })

  return () => {
    stop()
    letGo()
    set({ handStatus: 'off', handError: null, handPose: null, handSign: null, handNote: null, handThrottle: false })
  }
}
