// Rebuild the Ford Bronco Raptor download. It ships as one leather-textured
// material over everything (body, glass, tyres, tent), so this splits its
// meshes back into their original pieces and sorts them into paint, glass,
// trim, chassis, lamps, rims and tyres, with one node per wheel so they spin.
//
//   npm i --no-save @gltf-transform/core
//   node scripts/rebuild-bronco.mjs <unzipped>/scene.gltf bronco-raw.glb [part]
//   npx @gltf-transform/cli@4 optimize bronco-raw.glb public/models/bronco-raptor.glb \
//     --compress draco --texture-compress webp --texture-size 2048 \
//     --join false --flatten false --simplify false --instance false --palette false
//
// Passing a part name (paint, glass, head, ...) paints that part magenta and
// everything else dark, to check the sorting rules.
import { NodeIO } from '@gltf-transform/core'
const [src, dst, debugPart] = process.argv.slice(2)
const io = new NodeIO()
const doc = await io.read(src)
const root = doc.getRoot()
const buffer = root.listBuffers()[0]
const leather = root.listMaterials()[0]

// World bounds (the fractions below are of these). Length runs along Z (rear = 0),
// width along X, height along Y; the tent and ladder are included.
const W = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }
const worldPos = new Map()
for (const node of root.listNodes()) {
  const mesh = node.getMesh()
  if (!mesh) continue
  const m = node.getWorldMatrix()
  for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute('POSITION')
    const n = pos.getCount()
    const P = new Float32Array(n * 3)
    const v = [0, 0, 0]
    for (let i = 0; i < n; i++) {
      pos.getElement(i, v)
      for (let r = 0; r < 3; r++) {
        const w = m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r]
        P[i * 3 + r] = w
        W.min[r] = Math.min(W.min[r], w)
        W.max[r] = Math.max(W.max[r], w)
      }
    }
    worldPos.set(prim, P)
  }
}
const SZ = W.max.map((v, k) => v - W.min[k])
const fx = (v, k) => (v - W.min[k]) / SZ[k]

const lin = (hex) =>
  [0, 2, 4].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
const mat = (name, hex, metal, rough, extra = {}) => {
  const m = doc
    .createMaterial(name)
    .setBaseColorFactor([...lin(hex), extra.alpha ?? 1])
    .setMetallicFactor(metal)
    .setRoughnessFactor(rough)
    .setDoubleSided(true)
  if (extra.alpha !== undefined) m.setAlphaMode('BLEND')
  return m
}
const M = {
  paint: mat('Paint_Material', 'd4581a', 0.2, 0.35),
  glass: mat('Window_Material', '0c1014', 0.5, 0.05, { alpha: 0.5 }),
  trim: mat('Trim_Material', '1a1b1d', 0.1, 0.65),
  chassis: mat('Chassis_Material', '141414', 0.4, 0.7),
  rubber: mat('Tyre_Material', '101010', 0, 0.92),
  rim: mat('Rim_Material', '2a2c2f', 0.85, 0.35),
  head: mat('LightA_Material', 'e8ecf0', 0.6, 0.15),
  tail: mat('red_glass', '6a0505', 0.2, 0.2),
  letters: mat('Badge_Material', 'c8ccd0', 0.9, 0.3),
  ladder: mat('Ladder_Material', '9a9ea3', 0.9, 0.35),
  tent: mat('Tent_Material', '3a3c38', 0, 0.95),
  seat: leather, // the download's leather texture: right at home on the seats
  debug: mat('Debug_Material', 'ff00ff', 0, 0.5),
}
// Keep the leather's grain (normal map) but not its blotchy print, which reads as camouflage on the dash.
const print = leather.getBaseColorTexture()
leather
  .setName('Leather_Material')
  .setAlphaMode('OPAQUE')
  .setBaseColorTexture(null)
  .setBaseColorFactor([...lin('1c1c1e'), 1])
  .setMetallicFactor(0)
  .setRoughnessFactor(0.7)
  .setMetallicRoughnessTexture(null)
print?.dispose()

// Mesh roles by node name (see the solo renders).
const wheelMeshes = /^Object_(9|1[0135-9]|2[0145-8]|3[0-3])$/ // rim+sidewall, tread and lettering layers
const rimMeshes = /^Object_(9|1[013])$/
const role = {
  Object_3: 'ladder',
  Object_6: 'tent',
  Object_12: 'tent',
  Object_7: 'seat',
  Object_14: 'head',
  Object_2: 'trim',
  Object_5: 'trim',
  Object_4: 'chassis',
  Object_8: 'chassis',
  Object_29: 'trim',
}

function cornerKey(cx, cz) {
  if (fx(cz, 2) < 0.09) return 'Spare'
  return `Wheel_${fx(cz, 2) > 0.5 ? 'F' : 'R'}${fx(cx, 0) > 0.32 ? 'L' : 'R'}`
}

/** Connected pieces of a primitive (vertices welded by position): the original sub-objects. */
function components(P, I) {
  const n = P.length / 3
  const parent = new Int32Array(n).map((_, i) => i)
  const find = (a) => {
    while (parent[a] !== a) a = parent[a] = parent[parent[a]]
    return a
  }
  const key = new Map()
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(P[i * 3] * 20)},${Math.round(P[i * 3 + 1] * 20)},${Math.round(P[i * 3 + 2] * 20)}`
    const j = key.get(k)
    if (j === undefined) key.set(k, i)
    else parent[find(i)] = find(j)
  }
  for (let t = 0; t < I.length; t += 3) {
    const a = find(I[t])
    parent[find(I[t + 1])] = a
    parent[find(I[t + 2])] = a
  }
  const comps = new Map()
  for (let t = 0; t < I.length; t += 3) {
    const c = find(I[t])
    if (!comps.has(c)) comps.set(c, { tris: [], min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9], nrm: [0, 0, 0], area: 0 })
    const o = comps.get(c)
    o.tris.push(t)
    const a = I[t] * 3
    const b = I[t + 1] * 3
    const d = I[t + 2] * 3
    for (const q of [a, b, d])
      for (let k = 0; k < 3; k++) {
        o.min[k] = Math.min(o.min[k], P[q + k])
        o.max[k] = Math.max(o.max[k], P[q + k])
      }
    const e1 = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]]
    const e2 = [P[d] - P[a], P[d + 1] - P[a + 1], P[d + 2] - P[a + 2]]
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]
    o.area += Math.hypot(...cr) / 2
    for (let k = 0; k < 3; k++) o.nrm[k] += cr[k] / 2
  }
  for (const o of comps.values()) {
    o.flat = Math.hypot(...o.nrm) / (o.area || 1)
    o.u = { min: o.min.map((v, k) => fx(v, k)), max: o.max.map((v, k) => fx(v, k)) }
    o.dims = o.max.map((v, k) => v - o.min[k])
    o.centre = o.min.map((v, k) => (v + o.max[k]) / 2)
  }
  return [...comps.values()]
}

/** Body pieces (Object_22/23): sort each original sub-object into a part. */
function classifyBody(o) {
  const { u, flat, area } = o
  // Window panes: closed slabs (their two faces cancel: flat ~ 0) in the glasshouse.
  if (u.min[1] >= 0.38 && u.max[1] <= 0.61 && flat < 0.2 && area > 900 && o.tris.length <= 900) return 'glass'
  if (u.max[1] < 0.2) return 'chassis' // frame, axles, skid plates, steps
  if (u.min[1] < 0.15 && u.max[1] < 0.3) return 'chassis'
  // Round headlamps and their C-shaped running lights, either side of the grille;
  // the light strip across the grille.
  const side = u.max[0] < 0.17 || u.min[0] > 0.46
  if (u.min[2] > 0.89 && u.min[1] > 0.27 && u.max[1] < 0.36 && side) return 'head'
  if (u.min[2] > 0.92 && u.min[1] > 0.29 && u.max[1] < 0.33 && o.dims[1] < 3 && o.dims[0] > 60) return 'head'
  // The BRONCO letters on the grille.
  if (u.min[2] > 0.92 && u.min[1] > 0.29 && u.max[1] < 0.33 && flat < 0.05 && o.dims[0] < 25) return 'letters'
  // Tail lamps: upright clusters at the rear corners.
  if (u.max[2] < 0.095 && u.min[1] > 0.24 && u.max[1] < 0.4 && (u.max[0] < 0.13 || u.min[0] > 0.5)) return 'tail'
  // Bumpers, the grille surround and the fender flares are black on a Raptor.
  if (u.min[2] > 0.88 && u.max[1] < 0.37) return 'trim'
  if (u.max[2] < 0.12 && u.max[1] < 0.36) return 'trim'
  if ((u.min[0] < 0.035 || u.max[0] > 0.595) && u.max[1] < 0.42) return 'trim'
  if (area < 250) return 'trim' // hinges, bolts, badges, handles
  if (u.min[1] > 0.555) return 'trim' // the roof: a black hardtop
  return 'paint'
}

const groups = new Map()
const add = (node, prim, part, I, tris, nodeName = node.getName()) => {
  const k = `${nodeName}|${part}|${node.getName()}`
  if (!groups.has(k)) groups.set(k, { node, prim, part, nodeName, idx: [] })
  const g = groups.get(k)
  for (const t of tris) g.idx.push(I[t], I[t + 1], I[t + 2])
}

const rimRatio = Number(process.env.RIMR ?? 0.56)
for (const node of root.listNodes()) {
  const mesh = node.getMesh()
  if (!mesh) continue
  const name = node.getName()
  for (const prim of mesh.listPrimitives()) {
    const P = worldPos.get(prim)
    const I = prim.getIndices().getArray()
    if (role[name]) {
      const all = []
      for (let t = 0; t < I.length; t += 3) all.push(t)
      add(node, prim, role[name], I, all)
      continue
    }
    if (wheelMeshes.test(name)) {
      // Split per corner (the rear pair shares meshes), and the rim from the sidewall by radius.
      for (const o of components(P, I)) {
        const key = cornerKey(o.centre[0], o.centre[2])
        if (!rimMeshes.test(name)) {
          add(node, prim, 'rubber', I, o.tris, key)
          continue
        }
        const R = Math.max(o.dims[1], o.dims[2]) / 2
        const [, cy, cz] = o.centre
        const rim = []
        const rub = []
        for (const t of o.tris) {
          let y = 0
          let z = 0
          for (let j = 0; j < 3; j++) {
            y += P[I[t + j] * 3 + 1] / 3
            z += P[I[t + j] * 3 + 2] / 3
          }
          if (Math.hypot(y - cy, z - cz) < rimRatio * R) rim.push(t)
          else rub.push(t)
        }
        add(node, prim, 'rim', I, rim, key)
        add(node, prim, 'rubber', I, rub, key)
      }
      continue
    }
    for (const o of components(P, I)) add(node, prim, classifyBody(o), I, o.tris)
  }
}

// Write the groups as new nodes (same transform as their source), drop the old meshes.
const scene = root.listScenes()[0]
const parentOf = new Map()
for (const n of root.listNodes()) for (const c of n.listChildren()) parentOf.set(c, n)
const made = new Map()
const counts = {}
for (const g of groups.values()) {
  if (!g.idx.length) continue
  counts[g.part] = (counts[g.part] ?? 0) + g.idx.length / 3
  const big = g.idx.some((i) => i > 65535)
  const acc = doc.createAccessor().setType('SCALAR').setArray(big ? new Uint32Array(g.idx) : new Uint16Array(g.idx)).setBuffer(buffer)
  const material = debugPart ? (g.part === debugPart ? M.debug : M.trim) : M[g.part]
  const prim = doc.createPrimitive().setIndices(acc).setMaterial(material)
  for (const sem of g.prim.listSemantics()) prim.setAttribute(sem, g.prim.getAttribute(sem))
  const k = `${g.nodeName}|${g.node.getName()}`
  if (!made.has(k)) {
    const n = doc.createNode(g.nodeName).setMatrix(g.node.getMatrix())
    ;(parentOf.get(g.node) ?? scene).addChild(n)
    n.setMesh(doc.createMesh(g.nodeName))
    made.set(k, n)
  }
  made.get(k).getMesh().addPrimitive(prim)
}
const keep = new Set(made.values())
for (const n of root.listNodes()) {
  if (!n.getMesh() || keep.has(n)) continue
  const m = n.getMesh()
  n.setMesh(null)
  for (const p of m.listPrimitives()) p.dispose()
  m.dispose()
}
if (!debugPart) M.debug.dispose()
console.log(JSON.stringify(counts))
await io.write(dst, doc)
