import { FINISHES, PAINTS, PARTS, VIEWS } from '../data/config'

/**
 * Every hand sign the tracker can tell apart, and everything one can be
 * assigned to. The visitor's own choices live in the store (`bindings`).
 *
 * `fingers` (thumb to little finger, 1 = stretched out), `turn` and `arrow`
 * only describe the little picture of the sign (see HandGlyph).
 */
export const GESTURES = {
  pinch: { group: 'move', label: 'Pinch and move', how: 'Thumb and index finger together, then move', fingers: [1, 1, 0, 0, 0], pinch: true, arrow: 'all' },
  fist: { group: 'move', label: 'Fist and move', how: 'Close your hand, then move it', fingers: [0, 0, 0, 0, 0], arrow: 'all' },

  swipeRight: { group: 'swipe', label: 'Swipe right', how: 'Rest an open hand, then swipe', fingers: [1, 1, 1, 1, 1], arrow: 'right' },
  swipeLeft: { group: 'swipe', label: 'Swipe left', how: 'Rest an open hand, then swipe', fingers: [1, 1, 1, 1, 1], arrow: 'left' },
  swipeUp: { group: 'swipe', label: 'Swipe up', how: 'Rest an open hand, then swipe', fingers: [1, 1, 1, 1, 1], arrow: 'up' },
  swipeDown: { group: 'swipe', label: 'Swipe down', how: 'Rest an open hand, then swipe', fingers: [1, 1, 1, 1, 1], arrow: 'down' },

  peace: { group: 'hold', label: 'Peace sign', how: 'Index and middle finger up', fingers: [0, 1, 1, 0, 0] },
  pointUp: { group: 'hold', label: 'Point up', how: 'Index finger up', fingers: [0, 1, 0, 0, 0] },
  pointRight: { group: 'hold', label: 'Point right', how: 'Index finger to your right', fingers: [0, 1, 0, 0, 0], turn: 90 },
  pointLeft: { group: 'hold', label: 'Point left', how: 'Index finger to your left', fingers: [0, 1, 0, 0, 0], turn: -90 },
  pointDown: { group: 'hold', label: 'Point down', how: 'Index finger down', fingers: [0, 1, 0, 0, 0], turn: 180 },
  thumbUp: { group: 'hold', label: 'Thumbs up', how: 'Fist with the thumb up', fingers: [1, 0, 0, 0, 0], turn: 90 },
  thumbDown: { group: 'hold', label: 'Thumbs down', how: 'Fist with the thumb down', fingers: [1, 0, 0, 0, 0], turn: -90 },
  three: { group: 'hold', label: 'Three fingers', how: 'Index, middle and ring finger up', fingers: [0, 1, 1, 1, 0] },
  rock: { group: 'hold', label: 'Rock sign', how: 'Index and little finger up', fingers: [0, 1, 0, 0, 1] },
  callMe: { group: 'hold', label: 'Call me', how: 'Thumb and little finger out', fingers: [1, 0, 0, 0, 1] },
  pinky: { group: 'hold', label: 'Little finger', how: 'Only the little finger up', fingers: [0, 0, 0, 0, 1] },
  ell: { group: 'hold', label: 'L shape', how: 'Index finger up, thumb out wide', fingers: [1, 1, 0, 0, 0] },
}

export const GESTURE_GROUPS = {
  move: { label: 'Grab and move', hint: 'Follows your hand for as long as you hold it' },
  swipe: { label: 'Swipes', hint: 'Fires once per swipe' },
  hold: { label: 'Held signs', hint: 'Hold still for about half a second' },
}

/** What a grabbed movement can steer. */
export const MOVES = {
  none: 'Nothing',
  rotate: 'Rotate',
  zoom: 'Zoom',
}

/** What a swipe or a held sign can do, grouped for the menu. `perform` in control.js carries them out. */
export const ACTIONS = {
  none: { label: 'Nothing' },
  nextView: { label: 'Next view', group: 'Camera' },
  previousView: { label: 'Previous view', group: 'Camera' },
  ...Object.fromEntries(Object.entries(VIEWS).map(([id, view]) => [`view:${id}`, { label: `${view.label} view`, group: 'Camera', view: id }])),
  nextCar: { label: 'Next car', group: 'Cars' },
  previousCar: { label: 'Previous car', group: 'Cars' },
  nextCollection: { label: 'Next collection', group: 'Cars' },
  enter: { label: 'Step inside', group: 'Cabin' },
  exit: { label: 'Step out', group: 'Cabin' },
  toggleInterior: { label: 'Step in or out', group: 'Cabin' },
  configurator: { label: 'Open or close Configure', group: 'Configure' },
  nextPaint: { label: 'Next paint', group: 'Configure' },
  previousPaint: { label: 'Previous paint', group: 'Configure' },
  nextFinish: { label: 'Next finish', group: 'Configure' },
  ...Object.fromEntries(Object.entries(PARTS).map(([kind, part]) => [`part:${kind}`, { label: `Next ${part.label.toLowerCase()} colour`, group: 'Configure', part: kind }])),
  headlights: { label: 'Headlights on or off', group: 'Garage' },
  mute: { label: 'Sound on or off', group: 'Garage' },
  handsOff: { label: 'Turn hand control off', group: 'Garage' },
}

export const ACTION_GROUPS = [...new Set(Object.values(ACTIONS).map((action) => action.group))].filter(Boolean)

export const DEFAULT_BINDINGS = {
  pinch: 'rotate',
  fist: 'zoom',
  swipeRight: 'nextView',
  swipeLeft: 'previousView',
  peace: 'view:hero',
  pointUp: 'nextCar',
  thumbUp: 'enter',
  thumbDown: 'exit',
}

/** A complete, valid set of choices from whatever was saved (or nothing). */
export function readBindings(saved) {
  const valid = (id, value) => Object.hasOwn(GESTURES[id].group === 'move' ? MOVES : ACTIONS, value)
  return Object.fromEntries(
    Object.keys(GESTURES).map((id) => {
      const value = saved?.[id] ?? DEFAULT_BINDINGS[id] ?? 'none'
      return [id, valid(id, value) ? value : 'none']
    }),
  )
}

export const actionLabel = (gesture, value) =>
  GESTURES[gesture].group === 'move' ? MOVES[value] : ACTIONS[value].label

/** The car's own colour first, then the palette: the order shown in the configurator. */
export function paintsFor(car) {
  return [
    { name: 'Signature', hex: car.paint },
    ...PAINTS.filter((paint) => paint.hex.toLowerCase() !== car.paint.toLowerCase()),
  ]
}

/** Parts this car can repaint. Leather is only offered on cars you can sit in. */
export const partsFor = (car) =>
  Object.keys(PARTS).filter((kind) => car.rig[kind] && (kind !== 'leather' || car.rig.interior !== false))

export const FINISH_ORDER = Object.keys(FINISHES)
