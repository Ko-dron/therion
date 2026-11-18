/**
 * One theme per collection. The CSS side of each theme (fonts, UI colours)
 * lives in src/index.css under [data-theme]; this file holds what the 3D
 * scene, the motion system and the sound engine need.
 */
export const THEMES = {
  luxury: {
    label: 'Luxury',
    accent: '#D8B77A',
    light: '#FFE6C7', // warm white garage light
    motion: { duration: 1.4, stagger: 0.05, ease: [0.22, 1, 0.36, 1] },
  },
  motorsport: {
    label: 'Motorsport',
    accent: '#FF2B2B',
    light: '#DDE8FF', // cool white garage light
    motion: { duration: 0.55, stagger: 0.022, ease: [0.16, 1, 0.3, 1] },
  },
  hypercar: {
    label: 'Hypercar',
    accent: '#3D7BFF',
    light: '#D8E4FF', // cold white garage light
    motion: { duration: 0.85, stagger: 0.03, ease: [0.7, 0, 0.2, 1] },
  },
  offroad: {
    label: 'Off-road',
    accent: '#F2A03D',
    light: '#FFE0B8', // warm white garage light
    motion: { duration: 0.9, stagger: 0.035, ease: [0.34, 1.3, 0.64, 1] },
  },
}

/** Tab order in the garage. */
export const COLLECTION_ORDER = ['luxury', 'motorsport', 'hypercar', 'offroad']
