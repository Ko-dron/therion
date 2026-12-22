/**
 * Builds public/mediapipe/gesture_recognizer.task with Google's "lite" hand
 * landmark network instead of the "full" one, which takes about twice as long
 * per reading. Both have the same inputs and outputs, but the lite file lacks
 * the metadata block the Tasks library insists on, so that is copied over.
 *
 *   node scripts/build-hand-model.mjs <gesture_recognizer.task> <hand_landmark_lite.tflite> <out.task>
 *
 * Sources (both Apache 2.0): the .task file from
 * https://ai.google.dev/edge/mediapipe/solutions/vision/gesture_recognizer and
 * hand_landmark_lite.tflite from the npm package @mediapipe/hands@0.4.1675469240.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { crc32 } from 'node:zlib'

// --- FlatBuffers, just enough to read and extend a TFLite model ---
const field = (b, table, index) => {
  const vtable = table - b.readInt32LE(table)
  const at = 4 + 2 * index
  const offset = at < b.readUInt16LE(vtable) ? b.readUInt16LE(vtable + at) : 0
  return offset ? table + offset : 0
}
const follow = (b, at) => (at ? at + b.readUInt32LE(at) : 0)
const vector = (b, at) => Array.from({ length: b.readUInt32LE(at) }, (_, i) => follow(b, at + 4 + 4 * i))
const text = (b, at) => b.toString('utf8', at + 4, at + 4 + b.readUInt32LE(at))
const MODEL = { version: 0, codes: 1, subgraphs: 2, description: 3, buffers: 4, metadata: 6, signatures: 7 }
const METADATA = 'TFLITE_METADATA'

function readMetadata(b) {
  const model = b.readUInt32LE(0)
  const entry = vector(b, follow(b, field(b, model, MODEL.metadata))).find((e) => text(b, follow(b, field(b, e, 0))) === METADATA)
  const buffer = vector(b, follow(b, field(b, model, MODEL.buffers)))[b.readUInt32LE(field(b, entry, 1))]
  const data = follow(b, field(b, buffer, 0))
  return b.subarray(data + 4, data + 4 + b.readUInt32LE(data))
}

/** FlatBuffers offsets only point forward, so the new tables go in front of the old file. */
function addMetadata(old, metadata) {
  const model = old.readUInt32LE(0)
  const get = (index) => follow(old, field(old, model, index))
  const buffers = vector(old, get(MODEL.buffers))
  const entries = vector(old, get(MODEL.metadata))
  const size = Math.ceil((512 + 4 * (buffers.length + entries.length) + metadata.length) / 64) * 64
  const head = Buffer.alloc(size)
  let end = 8
  const take = (bytes, align = 4) => {
    end = Math.ceil(end / align) * align
    const at = end
    end += bytes
    return at
  }
  const point = (at, target) => head.writeUInt32LE(target - at, at)
  const table = (count) => {
    const vtable = take(4 + 2 * count)
    const at = take(4 + 4 * count)
    head.writeUInt16LE(4 + 2 * count, vtable)
    head.writeUInt16LE(4 + 4 * count, vtable + 2)
    head.writeInt32LE(at - vtable, at)
    return { slot: (i) => (head.writeUInt16LE(4 + 4 * i, vtable + 4 + 2 * i), at + 4 + 4 * i), at }
  }
  const list = (count) => {
    const at = take(4 + 4 * count)
    head.writeUInt32LE(count, at)
    return { slot: (i) => at + 4 + 4 * i, at }
  }

  head.write('TFL3', 4, 'latin1')
  const root = table(8)
  point(0, root.at)
  head.writeUInt32LE(old.readUInt32LE(field(old, model, MODEL.version)), root.slot(MODEL.version))
  for (const index of [MODEL.codes, MODEL.subgraphs, MODEL.description, MODEL.signatures])
    if (get(index)) point(root.slot(index), size + get(index))

  const newBuffers = list(buffers.length + 1)
  point(root.slot(MODEL.buffers), newBuffers.at)
  buffers.forEach((at, i) => point(newBuffers.slot(i), size + at))
  const newEntries = list(entries.length + 1)
  point(root.slot(MODEL.metadata), newEntries.at)
  entries.forEach((at, i) => point(newEntries.slot(i), size + at))

  const entry = table(2)
  point(newEntries.slot(entries.length), entry.at)
  const name = take(4 + METADATA.length + 1)
  head.writeUInt32LE(METADATA.length, name)
  head.write(METADATA, name + 4, 'latin1')
  point(entry.slot(0), name)
  head.writeUInt32LE(buffers.length, entry.slot(1))

  const buffer = table(1)
  point(newBuffers.slot(buffers.length), buffer.at)
  // The bytes themselves have to start on a multiple of 16.
  const data = take(16 + metadata.length, 16) + 12
  head.writeUInt32LE(metadata.length, data)
  metadata.copy(head, data + 4)
  point(buffer.slot(0), data)
  if (end > size) throw new Error('Header too small')
  return Buffer.concat([head, old])
}

// --- Zip: .task files are plain, uncompressed zips with 4-byte aligned entries ---
function unzip(b) {
  const tail = b.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'))
  const files = new Map()
  let at = b.readUInt32LE(tail + 16)
  for (let left = b.readUInt16LE(tail + 10); left > 0; left--) {
    if (b.readUInt16LE(at + 10) !== 0) throw new Error('Compressed entry')
    const [size, name, extra, comment] = [b.readUInt32LE(at + 24), b.readUInt16LE(at + 28), b.readUInt16LE(at + 30), b.readUInt16LE(at + 32)]
    const local = b.readUInt32LE(at + 42)
    const start = local + 30 + b.readUInt16LE(local + 26) + b.readUInt16LE(local + 28)
    files.set(b.toString('utf8', at + 46, at + 46 + name), b.subarray(start, start + size))
    at += 46 + name + extra + comment
  }
  return files
}

function zip(files) {
  const parts = []
  const central = []
  let offset = 0
  for (const [name, data] of files) {
    const pad = (4 - ((offset + 30 + name.length) % 4)) % 4
    const local = Buffer.alloc(30 + name.length + pad)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(0x21, 12) // 1 January 1980
    local.writeUInt32LE(crc32(data), 14)
    local.writeUInt32LE(data.length, 18)
    local.writeUInt32LE(data.length, 22)
    local.writeUInt16LE(name.length, 26)
    local.writeUInt16LE(pad, 28)
    local.write(name, 30, 'latin1')
    const entry = Buffer.alloc(46 + name.length)
    entry.writeUInt32LE(0x02014b50, 0)
    entry.writeUInt16LE(20, 4)
    local.copy(entry, 6, 4, 28)
    entry.writeUInt16LE(0, 30)
    entry.writeUInt32LE(offset, 42)
    entry.write(name, 46, 'latin1')
    parts.push(local, data)
    central.push(entry)
    offset += local.length + data.length
  }
  const directory = Buffer.concat(central)
  const tail = Buffer.alloc(22)
  tail.writeUInt32LE(0x06054b50, 0)
  tail.writeUInt16LE(files.size, 8)
  tail.writeUInt16LE(files.size, 10)
  tail.writeUInt32LE(directory.length, 12)
  tail.writeUInt32LE(offset, 16)
  return Buffer.concat([...parts, directory, tail])
}

const [taskPath, litePath, outPath] = process.argv.slice(2)
if (!outPath) throw new Error('Usage: node scripts/build-hand-model.mjs <task> <lite.tflite> <out.task>')
const task = unzip(readFileSync(taskPath))
const landmarker = unzip(task.get('hand_landmarker.task'))
const NETWORK = 'hand_landmarks_detector.tflite'
landmarker.set(NETWORK, addMetadata(readFileSync(litePath), readMetadata(landmarker.get(NETWORK))))
task.set('hand_landmarker.task', zip(landmarker))
writeFileSync(outPath, zip(task))
console.log(`${outPath}: ${(zip(task).length / 1e6).toFixed(1)} MB`)
