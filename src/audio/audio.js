import recordings from 'virtual:sound-manifest'

/**
 * Sound engine. Everything is synthesised with Web Audio, so the site needs
 * no audio files. Drop recordings into public/sounds to replace a sound:
 *   engine-motorsport.mp3, engine-luxury.mp3, engine-offroad.mp3,
 *   engine-hypercar.mp3,
 *   garage-door.mp3, ambient.mp3
 */
const SOUND_URL = `${import.meta.env.BASE_URL}sounds/`

const ENGINES = {
  luxury: { idle: 36, rev: 1.9, revTime: 0.7, cutoff: 420, drive: 1.5, volume: 0.3, rest: 0.035, lump: 0, crackles: 0 },
  motorsport: { idle: 52, rev: 3.3, revTime: 0.4, cutoff: 1500, drive: 5, volume: 0.38, rest: 0.05, lump: 0.15, crackles: 7 },
  hypercar: { idle: 46, rev: 3.8, revTime: 0.5, cutoff: 1100, drive: 4, volume: 0.4, rest: 0.05, lump: 0.05, crackles: 3 },
  offroad: { idle: 29, rev: 2.1, revTime: 0.6, cutoff: 380, drive: 3, volume: 0.36, rest: 0.05, lump: 0.45, crackles: 0 },
}

let ctx = null
let master = null
let noiseBuffer = null
let engine = null // { out, sources }
let ambientStarted = false
const buffers = {} // decoded recordings by name, e.g. "garage-door"

function init(muted = false) {
  if (ctx) return
  const AudioContext = window.AudioContext || window.webkitAudioContext
  if (!AudioContext) return
  ctx = new AudioContext()

  master = ctx.createGain()
  master.gain.value = muted ? 0 : 0.9
  const limiter = ctx.createDynamicsCompressor()
  master.connect(limiter).connect(ctx.destination)

  noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const samples = noiseBuffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1

  for (const file of recordings) {
    fetch(SOUND_URL + file)
      .then((response) => response.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data))
      .then((buffer) => {
        buffers[file.replace(/\.\w+$/, '')] = buffer
      })
      .catch(() => {
        // An unreadable recording just falls back to the generated sound.
      })
  }
}

function setMuted(muted) {
  if (!ctx) return
  master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.05)
}

// ── helpers ────────────────────────────────────────────────────────────────

function oscillator(type, frequency, start, stop) {
  const node = ctx.createOscillator()
  node.type = type
  node.frequency.value = frequency
  node.start(start)
  if (stop) node.stop(stop)
  return node
}

function filter(type, frequency, q = 0.7) {
  const node = ctx.createBiquadFilter()
  node.type = type
  node.frequency.value = frequency
  node.Q.value = q
  return node
}

function gain(value = 0) {
  const node = ctx.createGain()
  node.gain.value = value
  return node
}

function noise(start, stop) {
  const node = ctx.createBufferSource()
  node.buffer = noiseBuffer
  node.loop = true
  node.start(start, Math.random())
  node.stop(stop)
  return node
}

/** Linear envelope through [time, value] points. */
function envelope(param, points) {
  param.setValueAtTime(points[0][1], points[0][0])
  for (let i = 1; i < points.length; i++) param.linearRampToValueAtTime(points[i][1], points[i][0])
}

function burst(time, duration, { type = 'bandpass', frequency = 2000, q = 1, level = 0.1 }) {
  const out = gain()
  envelope(out.gain, [
    [time, 0],
    [time + 0.003, level],
    [time + duration, 0],
  ])
  noise(time, time + duration + 0.02)
    .connect(filter(type, frequency, q))
    .connect(out)
    .connect(master)
}

function playRecording(name, level = 0.8, loop = false) {
  const source = ctx.createBufferSource()
  source.buffer = buffers[name]
  source.loop = loop
  const out = gain(level)
  source.connect(out).connect(master)
  source.start()
  return { out, sources: [source] }
}

function saturation(drive) {
  const curve = new Float32Array(1024)
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(((i / (curve.length - 1)) * 2 - 1) * drive)
  return curve
}

// ── sounds ─────────────────────────────────────────────────────────────────

/** Soft click on selection. */
function tick() {
  if (!ctx) return
  const t = ctx.currentTime
  const osc = oscillator('sine', 2200, t, t + 0.06)
  osc.frequency.exponentialRampToValueAtTime(1200, t + 0.04)
  const out = gain()
  envelope(out.gain, [
    [t, 0],
    [t + 0.002, 0.05],
    [t + 0.05, 0],
  ])
  osc.connect(out).connect(master)
}

/** Relay clicks as the ceiling rings switch on. */
function lights(duration, rings) {
  if (!ctx) return
  const t = ctx.currentTime
  for (let i = 0; i < rings; i++) {
    const at = t + (duration * i) / rings
    burst(at, 0.03, { frequency: 3200, q: 2, level: 0.14 })
    burst(at, 0.12, { type: 'lowpass', frequency: 180, level: 0.2 })
  }
}

/** Motor hum, chain rattle, and a clunk when the door stops. */
function door(duration) {
  if (!ctx) return
  if (buffers['garage-door']) return void playRecording('garage-door', 0.7)
  const t = ctx.currentTime
  const end = t + duration

  const hum = gain()
  envelope(hum.gain, [
    [t, 0],
    [t + 0.15, 0.16],
    [end - 0.1, 0.16],
    [end, 0],
  ])
  const humFilter = filter('lowpass', 320)
  oscillator('sawtooth', 58, t, end + 0.05).connect(humFilter)
  oscillator('square', 116.5, t, end + 0.05).connect(humFilter)
  humFilter.connect(hum).connect(master)

  // Chain rattle: band-passed noise, chopped by a fast square LFO.
  const rattle = gain(0.035)
  const chop = gain(0.035)
  oscillator('square', 13, t, end).connect(chop).connect(rattle.gain)
  const rattleEnv = gain()
  envelope(rattleEnv.gain, [
    [t, 0],
    [t + 0.2, 1],
    [end - 0.05, 1],
    [end, 0],
  ])
  noise(t, end).connect(filter('bandpass', 2400, 1.2)).connect(rattle).connect(rattleEnv).connect(master)

  // Clunk.
  const thud = oscillator('sine', 90, end, end + 0.3)
  thud.frequency.exponentialRampToValueAtTime(38, end + 0.18)
  const thudOut = gain()
  envelope(thudOut.gain, [
    [end, 0],
    [end + 0.005, 0.5],
    [end + 0.25, 0],
  ])
  thud.connect(thudOut).connect(master)
  burst(end, 0.08, { type: 'lowpass', frequency: 700, level: 0.3 })
}

/** Starter crank → ignition → rev → idle, voiced per collection. */
function engineStart(kind) {
  if (!ctx) return
  engineStop(0.2)
  if (buffers[`engine-${kind}`]) {
    engine = playRecording(`engine-${kind}`, 0.8)
    return
  }
  const p = ENGINES[kind] ?? ENGINES.motorsport
  const t = ctx.currentTime + 0.02

  // Starter crank.
  const crankEnd = t + 0.8
  const crank = gain(0.05)
  const crankChop = gain(0.05)
  oscillator('square', 10.5, t, crankEnd).connect(crankChop).connect(crank.gain)
  const crankEnv = gain()
  envelope(crankEnv.gain, [
    [t, 0],
    [t + 0.04, 1],
    [crankEnd - 0.08, 1],
    [crankEnd, 0],
  ])
  noise(t, crankEnd).connect(filter('bandpass', 700, 0.8)).connect(crank)
  oscillator('sawtooth', 62, t, crankEnd).connect(filter('lowpass', 300)).connect(crank)
  crank.connect(crankEnv).connect(master)

  // Engine voice.
  const ignite = t + 0.75
  const revStart = ignite + 0.5
  const peak = revStart + p.revTime
  const idle = p.idle

  const out = gain()
  const lowpass = filter('lowpass', p.cutoff, 1.2)
  const shaper = ctx.createWaveShaper()
  shaper.curve = saturation(p.drive)
  const mix = gain(0.6)
  mix.connect(shaper).connect(lowpass).connect(out)

  const voices = [
    ['sawtooth', 1, 0.5],
    ['square', 0.5, 0.35],
    ['sawtooth', 2.01, 0.18],
    ['triangle', 1.5, 0.12],
  ]
  const sources = voices.map(([type, ratio, level]) => {
    const osc = oscillator(type, idle * ratio, ignite)
    envelope(osc.frequency, [
      [ignite, idle * 0.7 * ratio],
      [ignite + 0.2, idle * 1.25 * ratio],
      [revStart, idle * 1.1 * ratio],
      [peak, idle * p.rev * ratio],
    ])
    osc.frequency.setTargetAtTime(idle * ratio, peak + 0.05, 0.28)
    osc.connect(gain(level)).connect(mix)
    return osc
  })

  envelope(lowpass.frequency, [
    [ignite, p.cutoff],
    [revStart, p.cutoff],
    [peak, p.cutoff * 2.4],
  ])
  lowpass.frequency.setTargetAtTime(p.cutoff * 0.8, peak + 0.05, 0.3)

  envelope(out.gain, [
    [ignite, 0],
    [ignite + 0.08, p.volume * 0.8],
    [revStart, p.volume * 0.6],
    [peak, p.volume],
  ])
  out.gain.setTargetAtTime(p.volume * 0.45, peak + 0.1, 0.45)
  out.gain.setTargetAtTime(p.rest, peak + 2.2, 1.6) // settle to a quiet idle

  // Uneven idle (the off-road burble).
  const lumpy = gain(1)
  if (p.lump > 0) {
    const lfo = oscillator('sine', idle / 4, ignite)
    lfo.connect(gain(p.lump)).connect(lumpy.gain)
    sources.push(lfo)
  }
  out.connect(lumpy).connect(master)

  // Exhaust crackles on the overrun.
  for (let i = 0; i < p.crackles; i++) {
    burst(peak + 0.15 + Math.random() * 0.9, 0.03, {
      type: 'highpass',
      frequency: 1200,
      level: 0.1 + Math.random() * 0.16,
    })
  }

  engine = { out, sources }
}

function engineStop(fade = 0.9) {
  if (!ctx || !engine) return
  const { out, sources } = engine
  engine = null
  const t = ctx.currentTime
  out.gain.cancelScheduledValues(t)
  out.gain.setTargetAtTime(0, t, fade / 4)
  setTimeout(() => {
    for (const source of sources) {
      try {
        source.stop()
      } catch {
        // already stopped
      }
    }
    out.disconnect()
  }, (fade + 0.4) * 1000)
}

/** Slow, low pad that fades in after entering. */
function ambient() {
  if (!ctx || ambientStarted) return
  ambientStarted = true
  if (buffers.ambient) {
    const { out } = playRecording('ambient', 0, true)
    out.gain.linearRampToValueAtTime(0.35, ctx.currentTime + 5)
    return
  }
  const t = ctx.currentTime
  const out = gain()
  out.gain.linearRampToValueAtTime(0.05, t + 6)
  const lowpass = filter('lowpass', 420, 0.5)
  const sweep = gain(160)
  oscillator('sine', 0.05, t).connect(sweep).connect(lowpass.frequency)
  for (const [type, frequency, level] of [
    ['sine', 55, 1],
    ['sine', 82.6, 0.6],
    ['triangle', 110.3, 0.35],
    ['triangle', 164.4, 0.15],
  ]) {
    oscillator(type, frequency, t).connect(gain(level)).connect(lowpass)
  }
  lowpass.connect(out).connect(master)
}

export const audio = { init, setMuted, tick, lights, door, engineStart, engineStop, ambient }
