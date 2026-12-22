import { create } from 'zustand'
import { CARS, CAR_BY_ID, HERO_CAR_ID } from '../data/cars'
import { PARTS, TIER_ORDER, defaultTier, gpuName } from '../data/config'
import { readBindings } from '../hands/gestures'

const MUTE_KEY = 'therion:muted'

function readMuted() {
  try {
    return localStorage.getItem(MUTE_KEY) === '1'
  } catch {
    return false
  }
}

function writeMuted(muted) {
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0')
  } catch {
    // Storage can be unavailable (private mode); the setting just won't persist.
  }
}

const QUALITY_KEY = 'therion:quality'

/** The tier that worked last time on this graphics chip, and the highest one that did not fail. */
function readQuality() {
  try {
    const saved = JSON.parse(localStorage.getItem(QUALITY_KEY))
    if (saved?.gpu === gpuName() && TIER_ORDER.includes(saved.tier) && saved.ceiling in TIER_ORDER) return saved
  } catch {
    // Nothing saved, or storage is unavailable.
  }
  return { tier: defaultTier(), ceiling: TIER_ORDER.length - 1 }
}

function writeQuality(tier, ceiling) {
  try {
    localStorage.setItem(QUALITY_KEY, JSON.stringify({ gpu: gpuName(), tier, ceiling }))
  } catch {
    // The next visit starts from the guess again.
  }
}

const savedQuality = readQuality()

const GESTURES_KEY = 'therion:gestures'

/** What the visitor assigned to each hand sign, completed with the defaults. */
function savedBindings() {
  try {
    return readBindings(JSON.parse(localStorage.getItem(GESTURES_KEY)))
  } catch {
    return readBindings()
  }
}

function writeBindings(bindings) {
  try {
    localStorage.setItem(GESTURES_KEY, JSON.stringify(bindings))
  } catch {
    // The choices last until the page is closed.
  }
}

/**
 * The single source of truth. The UI and the 3D scene both read this store
 * and never talk to each other directly; the director (src/director) reacts
 * to changes here and drives the animation state.
 */
export const useGarage = create((set, get) => ({
  entered: false, // the visitor clicked "Enter the garage"
  stage: 'dark', // dark | moving | ready
  uiReady: false, // true once the first reveal has finished
  film: 'pending', // pending | playing | done: the scroll-driven landing film after the first reveal

  selectedId: HERO_CAR_ID, // what the visitor picked (UI + theme follow this at once)
  stageId: HERO_CAR_ID, // what is physically in the garage (changes mid-swap)
  browse: CAR_BY_ID[HERO_CAR_ID].collection, // collection tab being browsed
  loading: false, // the door is held shut while the next car's model finishes loading

  configs: Object.fromEntries(
    CARS.map((car) => [car.id, { paint: car.paint, finish: car.finish, rims: 'factory', calipers: 'factory', leather: 'factory' }]),
  ),
  headlights: true,
  view: 'hero',
  viewNonce: 0, // bumps on every view request so re-picking a view re-flies the camera
  interior: false, // the visitor is sitting in the driver's seat
  configOpen: false, // the configurator starts as a button in the corner

  muted: readMuted(),
  quality: savedQuality.tier,
  qualityCeiling: savedQuality.ceiling, // index of the highest tier auto mode may try
  qualityMode: 'auto', // auto | manual

  hands: false, // hand control; always off at the start, so the camera never opens by itself
  handStatus: 'off', // off | loading | on | error
  handError: null, // why it failed: a key into the messages in HandControl
  handThrottle: false, // draw 30 frames a second so tracking gets its share of the graphics chip
  handPose: null, // the signal being read right now
  handNote: null, // { text, id }: what the last signal did
  bindings: savedBindings(), // sign -> what it does (see hands/gestures.js)
  assigning: false, // the gesture panel is open: signs light up their row and do nothing else
  handSign: null, // { sign, id }: the last sign completed while assigning

  enter: () => set({ entered: true }),
  setStage: (stage) => set(stage === 'ready' ? { stage, uiReady: true } : { stage }),
  setStageCar: (stageId) => set({ stageId }),
  setFilm: (film) => set({ film }),
  selectCar: (selectedId) => set({ selectedId, browse: CAR_BY_ID[selectedId].collection, interior: false }),
  setInterior: (interior) => set({ interior, view: 'hero' }),
  setBrowse: (browse) => set({ browse }),

  setPaint: (paint) =>
    set((s) => ({ configs: { ...s.configs, [s.stageId]: { ...s.configs[s.stageId], paint } } })),
  setFinish: (finish) =>
    set((s) => ({ configs: { ...s.configs, [s.stageId]: { ...s.configs[s.stageId], finish } } })),
  /** Rims, calipers or leather (see PARTS in config.js). */
  setPart: (kind, option) =>
    set((s) => ({ configs: { ...s.configs, [s.stageId]: { ...s.configs[s.stageId], [kind]: option } } })),
  /** Like setPart, but also shows the part: the wheel close-up, or the cabin for leather. */
  choosePart: (kind, option) => {
    const s = get()
    s.setPart(kind, option)
    const { view } = PARTS[kind]
    if (view && s.interior) s.setInterior(false)
    else if (view && s.view !== view) s.setView(view)
    else if (!view && option !== 'factory' && !s.interior) s.setInterior(true)
  },
  setView: (view) => set((s) => ({ view, viewNonce: s.viewNonce + 1 })),
  toggleHeadlights: () => set((s) => ({ headlights: !s.headlights })),

  toggleMute: () =>
    set((s) => {
      writeMuted(!s.muted)
      return { muted: !s.muted }
    }),

  /** Top-bar control: Auto → Ultra → High → Balanced → Auto. */
  cycleQuality: () =>
    set((s) => {
      if (s.qualityMode === 'auto') return { qualityMode: 'manual', quality: 'ultra' }
      if (s.quality === 'ultra') return { quality: 'high' }
      if (s.quality === 'high') return { quality: 'balanced' }
      return { qualityMode: 'auto', quality: readQuality().tier }
    }),

  /**
   * Called by the frame-rate monitor; only acts in auto mode. A tier that
   * proved too slow is not tried again, so the picture never flips back and
   * forth. Returns whether the tier changed.
   */
  stepQuality: (direction) => {
    const s = get()
    if (s.qualityMode !== 'auto') return false
    const index = TIER_ORDER.indexOf(s.quality) + direction
    if (index < 0 || index > s.qualityCeiling) return false
    const qualityCeiling = direction < 0 ? index : s.qualityCeiling
    writeQuality(TIER_ORDER[index], qualityCeiling)
    set({ quality: TIER_ORDER[index], qualityCeiling })
    return true
  },

  setConfigOpen: (configOpen) => set({ configOpen }),
  setHands: (hands) => set(hands ? { hands } : { hands, assigning: false }),
  setAssigning: (assigning) => set({ assigning, handSign: null }),
  bind: (sign, action) =>
    set((s) => {
      const bindings = { ...s.bindings, [sign]: action }
      writeBindings(bindings)
      return { bindings }
    }),
  resetBindings: () => {
    const bindings = readBindings()
    writeBindings(bindings)
    set({ bindings })
  },
}))
