// The package does not export its engine files, hence the direct path.
import loader from '../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url'
import binary from '../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url'

const INTERVAL = 66 // ms between readings (about 15 a second)
const absolute = (path) => new URL(path, window.location.href).href

/** Why the camera did not start, as a key into the messages in HandControl. */
function reason(error) {
  if (error.name === 'NotAllowedError' || error.name === 'SecurityError') return 'blocked'
  if (error.name === 'NotFoundError' || error.name === 'OverconstrainedError') return 'missing'
  if (error.name === 'NotReadableError' || error.name === 'AbortError') return 'busy'
  return 'failed'
}

/**
 * Open the camera and read the hand in it until the returned function is
 * called. Pictures go to the worker on this device and nowhere else.
 */
export function startTracking({ onStream, onReady, onHand, onError }) {
  let stopped = false
  let stream = null
  let worker = null
  let timer = 0
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true

  const stop = () => {
    stopped = true
    clearTimeout(timer)
    worker?.terminate()
    stream?.getTracks().forEach((track) => track.stop())
    video.srcObject = null
  }
  const fail = (why, error) => {
    if (stopped) return
    if (error) console.warn('Hand control:', error)
    stop()
    onError(why)
  }

  const read = async () => {
    if (stopped) return
    const started = performance.now()
    if (document.hidden || video.readyState < 2) {
      timer = setTimeout(read, 200)
      return
    }
    try {
      const frame = await createImageBitmap(video)
      if (stopped) return frame.close()
      worker.onmessage = ({ data }) => {
        if (stopped) return
        if (data.error) return fail('failed', data.error)
        onHand(data.hand, performance.now(), data.took)
        // Slow machines get a breather between readings instead of a full core of work.
        timer = setTimeout(read, Math.max(INTERVAL - (performance.now() - started), data.took * 0.1, 4))
      }
      worker.postMessage({ frame, time: started }, [frame])
    } catch (error) {
      fail('failed', error)
    }
  }

  const open = async () => {
    if (!navigator.mediaDevices?.getUserMedia) return fail('unsupported')
    try {
      const opened = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 30 }, facingMode: 'user' },
      })
      // Switched off while the permission question was still open.
      if (stopped) return opened.getTracks().forEach((track) => track.stop())
      stream = opened
      stream.getVideoTracks()[0].addEventListener('ended', () => fail('lost'))
      video.srcObject = stream
      onStream(stream)
      await video.play()
    } catch (error) {
      return fail(reason(error), error)
    }
    if (stopped) return

    worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
    worker.onerror = (event) => fail('failed', event.message)
    worker.onmessage = ({ data }) => {
      if (stopped) return
      if (data.error) return fail('failed', data.error)
      onReady()
      read()
    }
    worker.postMessage({
      init: {
        loader: absolute(loader),
        binary: absolute(binary),
        model: absolute(`${import.meta.env.BASE_URL}mediapipe/gesture_recognizer.task`),
      },
    })
  }
  open()

  return stop
}
