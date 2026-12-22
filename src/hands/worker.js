import { GestureRecognizer } from '@mediapipe/tasks-vision'

/**
 * Hand tracking off the main thread, so it never holds up a 3D frame.
 * In:  { init: { loader, binary, model } }, then { frame: ImageBitmap, time }
 * Out: { ready } | { hand, took } | { error }
 */

// MediaPipe loads its engine with importScripts, which module workers refuse.
self.importScripts = (...urls) => {
  for (const url of urls) {
    const request = new XMLHttpRequest()
    request.open('GET', url, false)
    request.send()
    if (request.status !== 200) throw new Error(`Could not load ${url}`)
    ;(0, eval)(request.responseText) // our own bundled file, run in global scope
  }
}

let recognizer = null

self.onmessage = async ({ data }) => {
  try {
    if (data.init) {
      const { loader, binary, model } = data.init
      recognizer = await GestureRecognizer.createFromOptions(
        { wasmLoaderPath: loader, wasmBinaryPath: binary },
        // CPU on purpose: the graphics chip is busy drawing the garage, and takes far longer to start.
        { baseOptions: { modelAssetPath: model, delegate: 'CPU' }, runningMode: 'VIDEO', numHands: 1 },
      )
      // The first reading is many times slower than the rest: spend it on a blank picture.
      const blank = new OffscreenCanvas(320, 240)
      blank.getContext('2d').fillRect(0, 0, 320, 240)
      recognizer.recognizeForVideo(blank.transferToImageBitmap(), 0)
      self.postMessage({ ready: true })
      return
    }
    const started = performance.now()
    const { frame, time } = data
    const aspect = frame.width / frame.height
    const result = recognizer.recognizeForVideo(frame, time)
    frame.close()
    const points = result.landmarks[0]
    const best = result.gestures[0]?.[0]
    self.postMessage({
      hand: points ? { points, gesture: best?.categoryName ?? 'None', score: best?.score ?? 0, aspect } : null,
      took: performance.now() - started,
    })
  } catch (error) {
    self.postMessage({ error: String(error?.message ?? error) })
  }
}
