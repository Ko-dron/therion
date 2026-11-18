import { create } from 'zustand'
import { CARS, CAR_BY_ID, HERO_CAR_ID } from '../data/cars'
import { TIER_ORDER, defaultTier } from '../data/config'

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

/**
 * The single source of truth. The UI and the 3D scene both read this store
 * and never talk to each other directly; the director (src/director) reacts
 * to changes here and drives the animation state.
 */
export const useGarage = create((set) => ({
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

  muted: readMuted(),
  quality: defaultTier(),
  qualityMode: 'auto', // auto | manual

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
      return { qualityMode: 'auto', quality: defaultTier() }
    }),

  /** Called by the frame-rate monitor; only acts in auto mode. */
  stepQuality: (direction) =>
    set((s) => {
      if (s.qualityMode !== 'auto') return {}
      const index = TIER_ORDER.indexOf(s.quality) + direction
      if (index < 0 || index >= TIER_ORDER.length) return {}
      return { quality: TIER_ORDER[index] }
    }),
}))
