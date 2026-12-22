import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** Only plain, solid meshes: see-through ones have to be sorted one by one. */
const mergeable = (mesh) =>
  mesh.visible &&
  !mesh.isSkinnedMesh &&
  !mesh.isInstancedMesh &&
  !Array.isArray(mesh.material) &&
  !mesh.material.transparent &&
  !Object.keys(mesh.geometry.morphAttributes).length &&
  mesh.geometry.attributes.position?.array instanceof Float32Array

/** Geometries can only be joined when they carry the same kinds of data. */
const layout = ({ index, attributes }) =>
  (index ? 'i' : '') +
  Object.keys(attributes)
    .sort()
    .map((name) => {
      const { array, itemSize, normalized, isInterleavedBufferAttribute } = attributes[name]
      return `${name}:${array.constructor.name}:${itemSize}:${normalized}:${isInterleavedBufferAttribute ?? false}`
    })
    .join()

/** Mirrored parts are inside out once their mirroring is baked in: turn their triangles round. */
function flip(geometry) {
  if (!geometry.index) return false
  const { array } = geometry.index
  for (let i = 0; i < array.length; i += 3) [array[i], array[i + 2]] = [array[i + 2], array[i]]
  return true
}

/**
 * Car models come as hundreds of small meshes, and every one costs the
 * processor a draw call per frame. Join those that share a material and move
 * together (the body, or one wheel). `options` lists the repaintable meshes
 * (see buildCar) and is updated in place. Returns the new geometries.
 */
export function mergeParts(root, wheels, options) {
  root.updateMatrixWorld(true)
  const repaint = new Map()
  for (const { meshes } of Object.values(options)) for (const entry of meshes) repaint.set(entry.mesh, entry)

  const groups = new Map()
  const collect = (node, anchor) => {
    if (wheels.includes(node)) anchor = node
    if (node.isMesh && node.children.length === 0 && mergeable(node)) {
      const key = [anchor.uuid, node.material.uuid, repaint.get(node)?.custom.uuid, node.renderOrder, layout(node.geometry)].join()
      if (!groups.has(key)) groups.set(key, { anchor, meshes: [] })
      groups.get(key).meshes.push(node)
    }
    for (const child of node.children) collect(child, anchor)
  }
  collect(root, root)

  const made = []
  const toAnchor = new THREE.Matrix4()
  for (const { anchor, meshes } of groups.values()) {
    if (meshes.length < 2) continue
    const pieces = []
    const joined = []
    for (const mesh of meshes) {
      const piece = mesh.geometry.clone()
      toAnchor.copy(anchor.matrixWorld).invert().multiply(mesh.matrixWorld)
      if (toAnchor.determinant() < 0 && !flip(piece)) continue
      pieces.push(piece.applyMatrix4(toAnchor))
      joined.push(mesh)
    }
    const geometry = pieces.length > 1 ? mergeGeometries(pieces) : null
    if (!geometry) continue
    const merged = new THREE.Mesh(geometry, joined[0].material)
    merged.name = joined[0].name
    merged.renderOrder = joined[0].renderOrder
    anchor.add(merged)
    made.push(geometry)
    for (const mesh of joined) mesh.removeFromParent()

    const entry = repaint.get(joined[0])
    if (!entry) continue
    const gone = new Set(joined)
    for (const option of Object.values(options)) {
      if (!option.meshes.includes(entry)) continue
      option.meshes = option.meshes.filter(({ mesh }) => !gone.has(mesh))
      option.meshes.push({ ...entry, mesh: merged })
    }
  }

  // Nothing inside the car moves by itself except the wheels.
  root.traverse((node) => {
    if (wheels.includes(node)) return
    node.updateMatrix()
    node.matrixAutoUpdate = false
  })
  return made
}
