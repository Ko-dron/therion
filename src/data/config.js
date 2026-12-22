/** Configurator options, camera presets and quality tiers. */

export const PAINTS = [
  { name: 'Obsidian', hex: '#0B0B0D' },
  { name: 'Arctic White', hex: '#EDEEF0' },
  { name: 'Silver', hex: '#A9AEB4' },
  { name: 'Graphite', hex: '#4A4E54' },
  { name: 'Race Red', hex: '#C4161C' },
  { name: 'Papaya', hex: '#FF6A00' },
  { name: 'Solar Yellow', hex: '#D6C619' },
  { name: 'British Green', hex: '#1C4A3A' },
  { name: 'Deep Blue', hex: '#1B2F5E' },
  { name: 'Plum', hex: '#5B2A86' },
]

/** MeshPhysicalMaterial targets per finish. `flake` scales the sparkle normal map. */
export const FINISHES = {
  gloss: { label: 'Gloss', metalness: 0.15, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 0, flake: 0 },
  metallic: { label: 'Metallic', metalness: 0.9, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.04, iridescence: 0, flake: 1 },
  matte: { label: 'Matte', metalness: 0.25, roughness: 0.82, clearcoat: 0, clearcoatRoughness: 0.4, iridescence: 0, flake: 0 },
  pearl: { label: 'Pearl', metalness: 0.55, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 1, flake: 0.4 },
}

/**
 * Rims, brake calipers and interior leather. `factory` keeps the model's own
 * look; every other option repaints the parts the car's rig lists.
 */
export const PARTS = {
  rims: {
    label: 'Rims',
    view: 'wheel',
    options: {
      factory: { label: 'Factory' },
      silver: { label: 'Silver', color: '#c9cdd2', metalness: 1, roughness: 0.22 },
      gunmetal: { label: 'Gunmetal', color: '#3d4045', metalness: 1, roughness: 0.32 },
      black: { label: 'Gloss black', color: '#0c0c0d', metalness: 0.5, roughness: 0.15 },
      bronze: { label: 'Bronze', color: '#8c6a3a', metalness: 1, roughness: 0.3 },
    },
  },
  calipers: {
    label: 'Calipers',
    view: 'wheel',
    options: {
      factory: { label: 'Factory' },
      red: { label: 'Red', color: '#c0141a', metalness: 0.2, roughness: 0.35 },
      yellow: { label: 'Yellow', color: '#e3b310', metalness: 0.2, roughness: 0.35 },
      blue: { label: 'Blue', color: '#1d4fbf', metalness: 0.2, roughness: 0.35 },
      black: { label: 'Black', color: '#111113', metalness: 0.2, roughness: 0.4 },
    },
  },
  leather: {
    label: 'Leather',
    view: null, // seen from the driver's seat
    options: {
      factory: { label: 'Factory' },
      black: { label: 'Black', color: '#141414', metalness: 0, roughness: 0.6 },
      tan: { label: 'Cognac', color: '#8a4f26', metalness: 0, roughness: 0.55 },
      cream: { label: 'Ivory', color: '#d9cdb6', metalness: 0, roughness: 0.55 },
      red: { label: 'Oxblood', color: '#5e1018', metalness: 0, roughness: 0.55 },
    },
  },
}
export const PART_KINDS = Object.keys(PARTS)

/**
 * Camera presets in spherical coordinates around a target.
 * theta 0 = in front of the car (+Z), phi 0 = straight above.
 */
export const VIEWS = {
  hero: { label: 'Hero', theta: 0.62, phi: 1.37, radius: 8.4, tx: 0, ty: 0.7, tz: 0, fov: 35 },
  front: { label: 'Front', theta: 0, phi: 1.43, radius: 7, tx: 0, ty: 0.7, tz: 0, fov: 35 },
  rear: { label: 'Rear', theta: Math.PI, phi: 1.38, radius: 7, tx: 0, ty: 0.7, tz: 0, fov: 35 },
  side: { label: 'Side', theta: Math.PI / 2, phi: 1.45, radius: 7.4, tx: 0, ty: 0.7, tz: 0, fov: 35 },
  top: { label: 'Top', theta: 0.001, phi: 0.12, radius: 9.5, tx: 0, ty: 0.7, tz: 0, fov: 35 },
  wheel: { label: 'Wheel', theta: 1.2, phi: 1.45, radius: 2.5, tx: 0.84, ty: 0.36, tz: 1.16, fov: 35 },
}

/**
 * The landing film: camera shots at scroll positions (0..1), framed for the
 * hero car (the BMW M4, nose toward +Z, its left side toward +X). Each `id`
 * matches a caption in src/ui/Film.jsx. `hold` is the share of each stretch
 * the camera rests on a shot before moving on.
 */
const shot = (id, at, theta, phi, radius, tx, ty, tz, fov) => ({ id, at, cam: { theta, phi, radius, tx, ty, tz, fov } })
export const FILM = {
  hold: 0.18,
  shots: [
    shot('open', 0, 0.62, 1.37, 8.4, 0, 0.7, 0, 35),
    shot('glide', 0.15, 0.3, 0.72, 5.2, 0, 0.8, 1.2, 38),
    shot('roof', 0.29, 1.05, 0.75, 5.6, 0, 0.9, -1.1, 38),
    shot('headlight', 0.44, 0.62, 1.42, 1.7, 0.5, 0.7, 2.05, 30),
    shot('rim', 0.59, 1.32, 1.5, 2, 0.85, 0.38, 1.45, 30),
    shot('badge', 0.74, 2.9, 1.42, 1.9, 0, 0.9, -2.2, 30),
    // The director also caps each shot below the ceiling and inside the side
    // walls, since phones pull the camera back up to 2.1x (fitScale).
    shot('specs', 0.9, 4.55, 1.48, 6.8, 0, 0.75, 0, 34),
    shot('end', 1, 4.72, 1.46, 7.1, 0, 0.75, 0, 34),
  ],
}

/** `dpr` caps the resolution while things move, `still` once the picture rests. */
export const TIERS = {
  ultra: { label: 'Ultra', dpr: 2, still: 2, anisotropy: 16, smaa: false, floor: 1024, ao: true, msaa: 4, shadow: 1024 },
  high: { label: 'High', dpr: 1.5, still: 2, anisotropy: 8, smaa: false, floor: 512, ao: true, msaa: 2, shadow: 512 },
  balanced: { label: 'Balanced', dpr: 1, still: 1.35, anisotropy: 4, smaa: true, floor: 0, ao: false, msaa: 0, shadow: 256 },
}

/** Lowest to highest; the quality monitor steps along this list. */
export const TIER_ORDER = ['balanced', 'high', 'ultra']

/** The graphics chip's name, or '' if the browser hides it. */
let gpu = null
export function gpuName() {
  if (gpu !== null) return gpu
  gpu = ''
  try {
    const gl = document.createElement('canvas').getContext('webgl')
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    // No WebGL here; the canvas will say so itself.
  }
  return gpu
}

/** A first guess from the graphics chip; the frame-rate monitor corrects it from there. */
export function defaultTier() {
  const name = gpuName()
  const width = window.innerWidth
  const integrated = /Intel(?!.*\bArc\b)|Mali|Adreno|PowerVR|SwiftShader|llvmpipe|Basic Render/i.test(name)
  if (width < 768 || integrated) return 'balanced'
  if (width < 1200 || /Radeon(\(TM\))? Graphics|Vega \d|Apple/i.test(name)) return 'high'
  return 'ultra'
}
