import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useGarage } from '../store/useGarage'
import { audio } from '../audio/audio'
import { startHandControl } from '../hands/control'
import { actionLabel, GESTURES } from '../hands/gestures'
import { HOLD_MS } from '../hands/signals'

const ERRORS = {
  blocked: 'Camera access is blocked. Allow it from the icon in the address bar, then try again.',
  missing: 'No camera found. Connect one, then try again.',
  busy: 'Another app is using the camera. Close it, then try again.',
  lost: 'The camera was disconnected.',
  unsupported: 'This browser only allows the camera on a secure (https) page.',
  failed: 'Hand tracking could not start on this device.',
}

/** Thumb, index tip, and the other fingertips: enough to see that the hand is being followed. */
const DOTS = [4, 8, 12, 16, 20]

/** Camera preview, the signal being read, and a guide to the signs. Mounted while hand control is on. */
export function HandControl() {
  const hands = useGarage((s) => s.hands)
  const setHands = useGarage((s) => s.setHands)
  const status = useGarage((s) => s.handStatus)
  const error = useGarage((s) => s.handError)
  const pose = useGarage((s) => s.handPose)
  const note = useGarage((s) => s.handNote)
  const bindings = useGarage((s) => s.bindings)
  const assigning = useGarage((s) => s.assigning)
  const setAssigning = useGarage((s) => s.setAssigning)
  // Beside the configurator while it is open, above its button otherwise.
  const beside = useGarage((s) => s.configOpen && !s.interior && !s.assigning)
  const [guide, setGuide] = useState(true)
  const [attempt, setAttempt] = useState(0)
  const video = useRef(null)
  const dots = useRef([])

  useEffect(() => {
    if (!hands) return
    return startHandControl({
      onStream: (stream) => {
        if (video.current) video.current.srcObject = stream
      },
      onHand: (hand) => {
        dots.current.forEach((dot, index) => {
          if (!dot) return
          const point = hand?.points[DOTS[index]]
          dot.style.opacity = point ? 1 : 0
          if (point) {
            dot.style.left = `${(1 - point.x) * 100}%`
            dot.style.top = `${point.y * 100}%`
          }
        })
      },
    })
  }, [hands, attempt])

  const assigned = Object.keys(GESTURES).filter((id) => bindings[id] !== 'none')
  const counts = pose && (assigning || bindings[pose] !== 'none')
  const reading = {
    none: 'Show your hand',
    palm: 'Ready to swipe',
    sign: GESTURES[pose] && (assigning ? GESTURES[pose].label : counts ? actionLabel(pose, bindings[pose]) : `${GESTURES[pose].label}: not set`),
  }[pose === 'palm' ? 'palm' : pose ? 'sign' : 'none']
  const message = { loading: 'Starting the camera…', on: reading }[status]

  return (
    <motion.aside
      aria-label="Hand control"
      className={`absolute left-4 top-44 z-20 w-40 overflow-hidden rounded-2xl border border-white/15 bg-base/85 transition-[right,bottom] duration-500 ease-out md:w-52 desk:left-auto desk:top-auto ${
        beside ? 'desk:bottom-10 desk:right-[21.5rem]' : assigning ? 'desk:bottom-10 desk:right-8' : 'desk:bottom-28 desk:right-8'
      }`}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 16 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
    >
      {status === 'error' ? (
        <div className="space-y-3 p-4" role="alert">
          <p className="text-xs leading-relaxed text-ink/80">{ERRORS[error]}</p>
          <div className="flex gap-2">
            <PanelButton onClick={() => setAttempt((n) => n + 1)}>Try again</PanelButton>
            <PanelButton onClick={() => setHands(false)}>Turn off</PanelButton>
          </div>
        </div>
      ) : (
        <>
          <div className="relative aspect-[4/3] bg-black/50">
            <video ref={video} autoPlay muted playsInline className="h-full w-full -scale-x-100 object-fill" />
            {DOTS.map((point, index) => (
              <span
                key={point}
                ref={(dot) => {
                  dots.current[index] = dot
                }}
                className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent opacity-0"
              />
            ))}
            {/* Fills while a sign is being held. */}
            {HOLD_MS[pose] && counts && (
              <motion.span
                key={pose}
                className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-accent"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: HOLD_MS[pose] / 1000, ease: 'linear' }}
              />
            )}
            <AnimatePresence>{note && <Note key={note.id} text={note.text} />}</AnimatePresence>
          </div>
          <div className="flex h-11 items-center justify-between pl-3">
            <span className={`truncate text-xs ${counts ? 'text-ink' : 'text-ink/60'}`}>{message}</span>
            {!assigning && (
              <button
                type="button"
                aria-expanded={guide}
                onClick={() => setGuide((open) => !open)}
                className="h-11 cursor-pointer px-3 text-xs text-ink/60 transition-colors hover:text-ink"
              >
                Signs
              </button>
            )}
          </div>
          {guide && !assigning && (
            <div className="border-t border-white/10 px-3 pb-3 pt-2.5">
              <ul className="no-scrollbar max-h-44 md:max-h-32 desk:max-h-44 space-y-1.5 overflow-y-auto text-[0.6875rem] leading-tight">
                {assigned.map((id) => (
                  <li
                    key={id}
                    className={`flex justify-between gap-2 transition-colors ${id === pose ? 'text-accent' : 'text-ink/70'}`}
                  >
                    <span className="shrink-0">{GESTURES[id].label}</span>
                    <span className="text-right opacity-75">{actionLabel(id, bindings[id])}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => {
                  audio.tick()
                  setAssigning(true)
                }}
                className="mt-3 h-9 w-full cursor-pointer rounded-full border border-white/20 text-[0.6875rem] text-ink transition-colors hover:border-accent"
              >
                Assign gestures
              </button>
              <p className="mt-2 text-[0.6875rem] text-ink/50">Video stays on this device.</p>
            </div>
          )}
        </>
      )}
    </motion.aside>
  )
}

/** What the last signal did; fades by itself. */
function Note({ text }) {
  return (
    <motion.p
      role="status"
      className="absolute inset-x-2 top-2 rounded-lg bg-black/70 px-2 py-1 text-center text-xs text-ink"
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 0] }}
      exit={{ opacity: 0 }}
      transition={{ duration: 2, times: [0, 0.1, 0.8, 1] }}
    >
      {text}
    </motion.p>
  )
}

function PanelButton({ onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-9 flex-1 cursor-pointer rounded-full border border-white/20 text-[0.6875rem] text-ink transition-colors hover:border-accent"
    >
      {children}
    </button>
  )
}
