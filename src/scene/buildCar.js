import * as THREE from 'three'
import { useGarage } from '../store/useGarage'
import { FINISHES, PART_KINDS } from '../data/config'
import { mergeParts } from './mergeParts'

/** Fine random normals: makes metallic paint sparkle under the light panels. */
let flakes = null
function flakeNormalMap() {
  if (flakes) return flakes
  const size = 256
  const data = new Uint8Array(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    data[i * 4] = 128 + (Math.random() - 0.5) * 255
    data[i * 4 + 1] = 128 + (Math.random() - 0.5) * 255
    data[i * 4 + 2] = 255
    data[i * 4 + 3] = 255
  }
  flakes = new THREE.DataTexture(data, size, size)
  flakes.wrapS = flakes.wrapT = THREE.RepeatWrapping
  flakes.repeat.set(48, 48)
  flakes.needsUpdate = true
  return flakes
}

/**
 * Fallback eye point as fractions of the car's width, height and length:
 * left-hand drive (the car's left is +X), just under the roof, a little behind the middle.
 */
const DEFAULT_SEAT = [0.19, 0.8, -0.06]

/**
 * Does this mesh match a rig list? Strings match the mesh name or its
 * material name exactly; RegExps are tested against the material name and
 * the names of the mesh and all its ancestors. `{ node, material }` needs
 * both: a node RegExp matching the mesh or an ancestor, and the material name
 * (string or RegExp), for materials a model shares between unrelated parts.
 */
function matches(mesh, list) {
  if (!list) return false
  return list.some((entry) => {
    if (typeof entry === 'string') return entry === mesh.name || entry === mesh.material.name
    if (entry instanceof RegExp) return entry.test(mesh.material.name) || inside(mesh, entry)
    const name = mesh.material.name
    const material = typeof entry.material === 'string' ? entry.material === name : entry.material.test(name)
    return material && inside(mesh, entry.node)
  })
}

function inside(mesh, pattern) {
  for (let node = mesh; node; node = node.parent) if (pattern.test(node.name)) return true
  return false
}

/**
 * Turn a clone of a part's material into one the configurator can repaint:
 * the model's colour textures go, its surface detail (normal, AO) stays.
 */
function makeRepaintable(copy, factory) {
  copy.map = null
  copy.metalnessMap = null
  copy.roughnessMap = null
  copy.emissiveMap = null
  copy.vertexColors = false
  copy.emissive?.setScalar(0)
  copy.color ??= new THREE.Color()
  // A textured part starts from mid grey, so the first change still blends.
  if (factory.map) copy.color.setScalar(0.25)
  copy.needsUpdate = true
}

/**
 * Real refraction makes three.js draw the whole scene twice per frame, even for
 * one small lamp cover; plain blending is enough here.
 */
function makeClear(copy, opacity) {
  copy.transmission = 0
  copy.transparent = true
  copy.opacity = opacity
  copy.depthWrite = false
}

/**
 * Clone the GLB, swap in the materials the configurator controls, and (for
 * real models, which carry `rig.length`) orient, scale and ground the car and
 * assemble its wheels. See `src/data/cars.js` for the rig fields.
 */
export function buildCar(scene, car) {
  const { rig } = car
  const config = useGarage.getState().configs[car.id]
  const finish = FINISHES[config.finish]
  const model = scene.clone(true)

  // Real models are turned to face +Z here; the placeholder is turned by its parent.
  let root = model
  if (rig.length) {
    root = new THREE.Group()
    model.rotation.y += rig.yaw ?? 0
    root.add(model)
  }
  root.updateMatrixWorld(true)

  const paint = new THREE.MeshPhysicalMaterial({
    color: config.paint,
    metalness: finish.metalness,
    roughness: finish.roughness,
    clearcoat: finish.clearcoat,
    clearcoatRoughness: finish.clearcoatRoughness,
    iridescence: finish.iridescence,
    iridescenceIOR: 1.7,
    iridescenceThicknessRange: [180, 520],
  })
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#0c1014',
    metalness: 0.9,
    roughness: 0.05,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  })

  const owned = [paint, glass]
  const head = []
  const tail = []
  const wheels = []
  // Per configurable part: the meshes with their factory and repaintable materials.
  const options = Object.fromEntries(PART_KINDS.map((kind) => [kind, { meshes: [], materials: [] }]))

  // One edited copy per source material, shared by every mesh that uses it.
  const copies = new Map()
  const copyOf = (material, key, edit) => {
    const id = `${key}:${material.uuid}`
    if (!copies.has(id)) {
      const copy = material.clone()
      edit(copy)
      owned.push(copy)
      copies.set(id, copy)
    }
    return copies.get(id)
  }
  const glow = (mesh, color, list) => {
    mesh.material = copyOf(mesh.material, color, (copy) => {
      copy.emissive = new THREE.Color(color)
      copy.emissiveIntensity = 0
      // On lamp texture sheets, let only the bright parts of the texture glow.
      if (copy.map && !copy.emissiveMap) copy.emissiveMap = copy.map
      if (copy.transmission > 0) makeClear(copy, 0.6) // coloured lamp covers
      list.push(copy)
    })
  }

  // Drop anything that isn't the car (backdrops, props).
  const meshes = []
  root.traverse((node) => node.isMesh && meshes.push(node))
  const kept = meshes.filter((mesh) => {
    if (!matches(mesh, rig.hide)) return true
    mesh.removeFromParent()
    return false
  })

  const bounds = new THREE.Box3().setFromObject(root)
  const centre = bounds.getCenter(new THREE.Vector3())
  const halfLength = (bounds.max.z - bounds.min.z) / 2
  const box = new THREE.Box3()
  const point = new THREE.Vector3()

  const spinning = []
  const fixed = []
  const loose = [] // candidates for `wheelFill`

  root.traverse((node) => {
    if (rig.wheels?.includes(node.name)) wheels.push(node)
  })

  for (const node of kept) {
    // Calipers often sit inside a model's wheel groups: fixed wins over spinning.
    if (matches(node, rig.wheelFixed)) fixed.push(node)
    else if (matches(node, rig.wheelParts)) spinning.push(node)
    else loose.push(node)

    // Fill in looks the file is missing (some downloads ship without colours).
    const tint = rig.tints?.find(([entry]) => matches(node, [entry]))
    if (tint) {
      const [, look] = tint
      node.material = copyOf(node.material, `tint${rig.tints.indexOf(tint)}`, (copy) => {
        if (look.color) copy.color.set(look.color)
        if (look.metalness !== undefined) copy.metalness = look.metalness
        if (look.roughness !== undefined) copy.roughness = look.roughness
        if (look.opacity !== undefined) {
          copy.transparent = true
          copy.opacity = look.opacity
        }
        if (look.opaque) {
          copy.transparent = false
          copy.depthWrite = true
          copy.alphaTest = 0
          copy.opacity = 1
        }
      })
    }

    // Decided on the model's own material, before the steps below swap it out.
    const part = PART_KINDS.find((kind) => matches(node, rig[kind]))

    if (matches(node, rig.paint)) {
      node.material = paint
      // The flake map needs UVs; skip it on models without them.
      if (rig.flake !== false && node.geometry.attributes.uv && !paint.normalMap) {
        paint.normalMap = flakeNormalMap()
        paint.normalScale.setScalar(finish.flake * 0.15)
      }
    } else if (matches(node, rig.glass)) node.material = glass
    else if (matches(node, rig.headlights)) glow(node, '#ffffff', head)
    else if (matches(node, rig.taillights)) glow(node, '#ff1a1a', tail)
    else if (matches(node, rig.lights)) {
      // Shared lamp material: decide front or rear by where the mesh sits.
      const along = (box.setFromObject(node).getCenter(point).z - centre.z) / halfLength
      if (along > 0.35) glow(node, '#ffffff', head)
      else if (along < -0.35) glow(node, '#ff1a1a', tail)
      // One mesh for every lamp: white glow through the lamp texture, so the
      // rear lamps' own red shows at the back.
      else glow(node, '#ffffff', head)
    } else if (node.material.transmission > 0) {
      node.material = copyOf(node.material, 'clear', (copy) => makeClear(copy, 0.3))
    }

    // Rims, calipers and leather the configurator can repaint. The factory
    // look is whatever the steps above left (body-coloured calipers stay so).
    if (part) {
      const factory = node.material
      const custom = copyOf(factory, part, (copy) => {
        makeRepaintable(copy, factory)
        options[part].materials.push(copy)
      })
      options[part].meshes.push({ mesh: node, factory, custom })
    }
  }

  let wheelRadius = rig.wheelRadius ?? 0.34
  if (spinning.length) {
    wheelRadius = mountWheels(root, bounds, spinning, fixed, rig.wheelFill ? loose : [], rig.unsteer ?? 0, wheels)
  }

  // Scale to the car's real length, centre it and sit it on the ground.
  const seat = new THREE.Vector3(0.37, 1.05, -0.1)
  let stage = root
  if (rig.length) {
    bounds.setFromObject(root)
    const scale = rig.length / (bounds.max.z - bounds.min.z)
    stage = new THREE.Group()
    stage.scale.setScalar(scale)
    stage.position.set(
      (-(bounds.min.x + bounds.max.x) / 2) * scale,
      -bounds.min.y * scale,
      (-(bounds.min.z + bounds.max.z) / 2) * scale,
    )
    stage.add(root)
    wheelRadius *= scale

    // Extras hanging off one side (a ladder) pull the centre away from the body.
    stage.position.x += rig.nudge ?? 0

    // The driver's eye point: the rig's own, or a guess from the car's proportions.
    if (rig.seat) seat.fromArray(rig.seat)
    else bounds.getSize(seat).multiplyScalar(scale).multiply(point.fromArray(DEFAULT_SEAT))
  }

  owned.push(...mergeParts(stage, wheels, options))

  return { root: stage, yaw: rig.length ? 0 : rig.yaw, paint, head, tail, wheels, wheelRadius, seat, options, owned }
}

/**
 * Gather loose wheel parts into wheels, one per corner of the car. Each wheel
 * gets a pivot on its axle, so it spins true wherever the parts' own origins
 * are. With `loose` meshes given, anything sitting wholly inside a tyre joins
 * that wheel too. Returns the wheel radius in model units.
 */
function mountWheels(root, carBounds, spinning, fixed, loose, unsteer, wheels) {
  const centre = carBounds.getCenter(new THREE.Vector3())
  const carSize = carBounds.getSize(new THREE.Vector3())
  const box = new THREE.Box3()
  const point = new THREE.Vector3()
  const corners = new Map()
  // A part that runs half the car's length, or sits on the centreline (a spare
  // wheel), cannot belong to one wheel: leave it where it is.
  const usable = (mesh) => {
    box.setFromObject(mesh).getCenter(point)
    return box.max.z - box.min.z < carSize.z * 0.3 && Math.abs(point.x - centre.x) > carSize.x * 0.1
  }
  spinning = spinning.filter(usable)
  fixed = fixed.filter(usable)
  const cornerOf = (mesh) => {
    box.setFromObject(mesh).getCenter(point)
    const key = (point.x > centre.x ? 1 : 0) + (point.z > centre.z ? 2 : 0)
    if (!corners.has(key)) corners.set(key, { front: key >= 2, bounds: new THREE.Box3(), spinning: [], fixed: [] })
    return corners.get(key)
  }
  for (const mesh of spinning) {
    const corner = cornerOf(mesh)
    corner.spinning.push(mesh)
    corner.bounds.union(box)
  }
  for (const mesh of fixed) cornerOf(mesh).fixed.push(mesh)

  for (const mesh of loose) {
    box.setFromObject(mesh)
    for (const corner of corners.values()) {
      const margin = (corner.bounds.max.y - corner.bounds.min.y) * 0.03
      if (corner.bounds.clone().expandByScalar(margin).containsBox(box)) {
        corner.spinning.push(mesh)
        break
      }
    }
  }

  let radius = 0
  for (const corner of corners.values()) {
    if (!corner.spinning.length) continue
    const hub = new THREE.Group() // sits on the axle
    const axle = new THREE.Group() // spins about the car's own axle line
    const straight = new THREE.Group() // straightens a wheel modelled steered, inside the spin
    const brake = new THREE.Group() // same for the parts that don't spin
    corner.bounds.getCenter(hub.position)
    root.worldToLocal(hub.position)
    hub.add(axle, brake)
    axle.add(straight)
    root.add(hub)
    hub.updateMatrixWorld(true)
    for (const mesh of corner.spinning) straight.attach(mesh)
    for (const mesh of corner.fixed) brake.attach(mesh)
    // Straightening outside the spin would spin the wheel about its steered
    // axis, and it would wobble out through the wheel arch as the car rolls.
    if (corner.front) straight.rotation.y = brake.rotation.y = unsteer
    wheels.push(axle)
    radius = Math.max(radius, (corner.bounds.max.y - corner.bounds.min.y) / 2)
  }
  root.updateMatrixWorld(true)
  return radius
}
