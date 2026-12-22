import { useEffect, useRef } from 'react'
import { motion } from 'motion/react'
import { useGarage } from '../store/useGarage'
import { ACTION_GROUPS, ACTIONS, GESTURE_GROUPS, GESTURES, MOVES } from '../hands/gestures'
import { audio } from '../audio/audio'
import { HandGlyph } from './HandGlyph'

const GESTURE_IDS = Object.keys(GESTURES)

/**
 * Every sign the camera can read, each with a menu for what it does. While it
 * is open, signs only light up their own row, so they can be tried safely.
 */
export function GesturePanel() {
  const bindings = useGarage((s) => s.bindings)
  const pose = useGarage((s) => s.handPose)
  const done = useGarage((s) => s.handSign)
  const { bind, resetBindings, setAssigning } = useGarage.getState()
  const list = useRef(null)
  const close = useRef(null)
  const shown = GESTURES[pose] ? pose : done?.sign

  useEffect(() => {
    close.current?.focus()
    const onKey = (event) => {
      if (event.key !== 'Escape') return
      event.stopImmediatePropagation() // Escape also leaves the cabin
      setAssigning(false)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [setAssigning])

  // Bring the sign being shown into view. Scrolls only the list, not the page around it.
  useEffect(() => {
    const row = shown && list.current?.querySelector(`[data-sign="${shown}"]`)
    if (!row) return
    const { scrollTop, clientHeight } = list.current
    const top = row.offsetTop
    if (top >= scrollTop && top + row.offsetHeight <= scrollTop + clientHeight) return
    list.current.scrollTo({ top: top - (clientHeight - row.offsetHeight) / 2, behavior: 'smooth' })
  }, [shown])

  return (
    <motion.section
      role="dialog"
      aria-label="Assign gestures"
      className="absolute inset-x-2 bottom-2 top-[23rem] z-30 flex flex-col overflow-hidden rounded-2xl border border-white/15 bg-base/95 md:left-[15.5rem] md:right-4 md:top-32 desk:bottom-10 desk:left-8 desk:right-auto desk:top-24 desk:w-[min(56rem,calc(100vw-19rem))]"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 24 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
    >
      <header className="flex items-start justify-between gap-4 border-b border-white/10 p-4 md:px-6 md:py-5">
        <div>
          <h2 className="text-[1rem] font-medium text-ink">Your gestures</h2>
          <p className="mt-1 text-xs text-ink/60">Show a sign to the camera to find it here, then choose what it does.</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => {
              audio.tick()
              resetBindings()
            }}
            className="h-11 cursor-pointer rounded-full px-4 text-xs text-ink/60 transition-colors hover:text-ink"
          >
            Reset
          </button>
          <button
            ref={close}
            type="button"
            onClick={() => {
              audio.tick()
              setAssigning(false)
            }}
            className="h-11 cursor-pointer rounded-full border border-white/20 px-5 text-xs transition-colors hover:border-accent"
          >
            Done
          </button>
        </div>
      </header>

      <div ref={list} className="no-scrollbar relative flex-1 space-y-6 overflow-y-auto p-4 md:p-6">
        {Object.entries(GESTURE_GROUPS).map(([group, { label, hint }]) => (
          <section key={group}>
            <div className="mb-2 flex flex-wrap items-baseline gap-x-3">
              <h3 className="label">{label}</h3>
              <p className="text-[0.6875rem] text-ink/50">{hint}</p>
            </div>
            <ul className="grid gap-2 lg:grid-cols-2">
              {GESTURE_IDS.filter((id) => GESTURES[id].group === group).map((id) => (
                <Row key={id} id={id} value={bindings[id]} active={shown === id} onPick={bind} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </motion.section>
  )
}

function Row({ id, value, active, onPick }) {
  const gesture = GESTURES[id]
  return (
    <li
      data-sign={id}
      className={`flex items-center gap-3 rounded-xl border px-3 py-2 transition-colors ${
        active ? 'border-accent bg-white/10' : 'border-white/10'
      }`}
    >
      <span className={`shrink-0 ${active ? 'text-accent' : 'text-ink/80'}`}>
        <HandGlyph gesture={gesture} size={40} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm">{gesture.label}</span>
        <span className="block text-[0.6875rem] leading-snug text-ink/50">{gesture.how}</span>
      </span>
      <select
        aria-label={`${gesture.label} does`}
        value={value}
        onChange={(event) => {
          audio.tick()
          onPick(id, event.target.value)
        }}
        className={`h-11 w-36 shrink-0 md:w-44 cursor-pointer rounded-lg border border-white/15 bg-base px-2 text-xs [color-scheme:dark] ${
          value === 'none' ? 'text-ink/50' : 'text-ink'
        }`}
      >
        {gesture.group === 'move' ? (
          Object.entries(MOVES).map(([move, label]) => (
            <option key={move} value={move}>
              {label}
            </option>
          ))
        ) : (
          <>
            <option value="none">{ACTIONS.none.label}</option>
            {ACTION_GROUPS.map((group) => (
              <optgroup key={group} label={group}>
                {Object.entries(ACTIONS)
                  .filter(([, action]) => action.group === group)
                  .map(([action, { label }]) => (
                    <option key={action} value={action}>
                      {label}
                    </option>
                  ))}
              </optgroup>
            ))}
          </>
        )}
      </select>
    </li>
  )
}
