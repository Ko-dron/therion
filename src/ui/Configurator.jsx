import { useEffect, useRef } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useGarage } from '../store/useGarage'
import { CAR_BY_ID } from '../data/cars'
import { FINISHES, PARTS, VIEWS } from '../data/config'
import { paintsFor, partsFor } from '../hands/gestures'
import { audio } from '../audio/audio'

const EASE = [0.22, 1, 0.36, 1]

/** The panel grows out of the button in the corner: a circle widening from where the button sits. */
const CORNER = 'calc(100% - 4.5rem) calc(100% - 1.5rem)'
const PANEL = {
  closed: { clipPath: `circle(8% at ${CORNER})`, opacity: 0, transition: { duration: 0.32, ease: [0.4, 0, 1, 1] } },
  open: {
    clipPath: `circle(150% at ${CORNER})`,
    opacity: 1,
    transition: {
      clipPath: { duration: 0.75, ease: EASE },
      opacity: { duration: 0.15 },
      delayChildren: 0.12,
      staggerChildren: 0.05,
    },
  },
}
const PANEL_STILL = { closed: { opacity: 0 }, open: { opacity: 1 } }
/** Each section rises into place just after the circle passes it. */
const RISE = {
  closed: { opacity: 0, y: 22 },
  open: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE, staggerChildren: 0.022 } },
}
const POP = {
  closed: { opacity: 0, scale: 0.3 },
  open: { opacity: 1, scale: 1, transition: { type: 'spring', stiffness: 460, damping: 24 } },
}

/**
 * Paint, finish, parts, camera views and headlights. Rests as a button in the
 * corner and opens into a panel (a bottom sheet on phones).
 */
export function Configurator() {
  const open = useGarage((s) => s.configOpen)
  const wasOpen = useRef(false)

  useEffect(() => {
    if (open) wasOpen.current = true
  }, [open])

  return (
    <motion.div
      className="pointer-events-none absolute inset-0 z-20"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
    >
      <AnimatePresence>{open ? <Panel key="panel" /> : <Launcher key="launcher" returning={wasOpen} />}</AnimatePresence>
    </motion.div>
  )
}

function Launcher({ returning }) {
  const paint = useGarage((s) => s.configs[s.stageId].paint)
  const setConfigOpen = useGarage((s) => s.setConfigOpen)
  const button = useRef(null)

  // Closing the panel hands the keyboard back to the button that opened it.
  useEffect(() => {
    if (returning.current) button.current?.focus()
  }, [returning])

  return (
    <motion.button
      ref={button}
      type="button"
      aria-expanded={false}
      onClick={() => {
        audio.tick()
        setConfigOpen(true)
      }}
      className="glass group pointer-events-auto absolute bottom-[max(env(safe-area-inset-bottom),1rem)] right-4 flex h-12 cursor-pointer items-center gap-3 rounded-full pl-4 pr-5 transition-colors hover:border-accent md:bottom-10 md:right-8"
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.12 } }}
      whileTap={{ scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
    >
      <span
        className="h-5 w-5 rounded-full border border-white/40 transition-transform duration-300 group-hover:scale-125"
        style={{ background: paint }}
      />
      <span className="text-xs font-medium tracking-wide">Configure</span>
    </motion.button>
  )
}

function Panel() {
  const car = useGarage((s) => CAR_BY_ID[s.stageId])
  const config = useGarage((s) => s.configs[s.stageId])
  const view = useGarage((s) => s.view)
  const headlights = useGarage((s) => s.headlights)
  const { setPaint, setFinish, choosePart, setView, setInterior, toggleHeadlights, setConfigOpen } = useGarage.getState()
  const still = useReducedMotion()
  const close = useRef(null)
  const kinds = partsFor(car)
  const act = (fn) => (value) => {
    audio.tick()
    fn(value)
  }

  useEffect(() => {
    close.current?.focus({ preventScroll: true })
    const onKey = (event) => event.key === 'Escape' && setConfigOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setConfigOpen])

  return (
    <motion.aside
      aria-label="Configurator"
      className="pointer-events-auto absolute inset-x-0 bottom-0 flex max-h-[62dvh] flex-col rounded-t-2xl border border-white/15 bg-base/95 md:inset-x-auto md:bottom-10 md:right-8 md:max-h-[calc(100dvh-9rem)] md:w-72 md:rounded-2xl"
      variants={still ? PANEL_STILL : PANEL}
      initial="closed"
      animate="open"
      exit="closed"
    >
      {/* The current paint washes over the panel as it opens. */}
      {!still && (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[inherit]"
          style={{ background: config.paint }}
          initial={{ opacity: 0.7 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        />
      )}

      <div className="relative flex h-14 shrink-0 items-center justify-between pl-5 pr-1.5">
        <h2 className="text-sm font-medium">Configure</h2>
        <button
          ref={close}
          type="button"
          aria-label="Close configurator"
          onClick={() => act(setConfigOpen)(false)}
          className="grid h-11 w-11 cursor-pointer place-items-center rounded-full text-ink/70 transition-[color,rotate] duration-300 hover:rotate-90 hover:text-ink"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <path d="M5 5l14 14M19 5L5 19" />
          </svg>
        </button>
      </div>

      <div className="no-scrollbar relative space-y-5 overflow-y-auto px-5 pb-[max(env(safe-area-inset-bottom),1rem)] pt-1">
        <Section title="Paint">
          <div className="no-scrollbar -mx-5 flex gap-1 overflow-x-auto px-5 md:mx-0 md:grid md:grid-cols-5 md:gap-2 md:overflow-visible md:px-0">
            {paintsFor(car).map((paint) => {
              const active = paint.hex.toLowerCase() === config.paint.toLowerCase()
              return (
                <motion.button
                  key={paint.hex}
                  variants={POP}
                  type="button"
                  title={paint.name}
                  aria-label={paint.name}
                  aria-pressed={active}
                  onClick={() => act(setPaint)(paint.hex)}
                  className="grid aspect-square w-11 shrink-0 cursor-pointer place-items-center rounded-full md:w-auto"
                >
                  <span
                    className={`h-8 w-8 rounded-full border transition-[outline-color,transform] outline-offset-2 outline-1 outline ${
                      active ? 'scale-100 border-white/60 outline-accent' : 'scale-90 border-white/20 outline-transparent hover:scale-100'
                    }`}
                    style={{ background: paint.hex }}
                  />
                </motion.button>
              )
            })}
          </div>
        </Section>

        <Section title="Finish">
          <Chips options={FINISHES} value={config.finish} onPick={act(setFinish)} />
        </Section>

        {kinds.length > 0 && (
          <motion.section variants={RISE} className="space-y-1">
            {kinds.map((kind) => (
              <PartRow
                key={kind}
                kind={kind}
                value={config[kind]}
                onPick={(option) => {
                  audio.tick()
                  choosePart(kind, option)
                }}
              />
            ))}
          </motion.section>
        )}

        <Section title="View">
          <Chips options={VIEWS} value={view} onPick={act(setView)} />
        </Section>

        <motion.div variants={RISE} className="space-y-2">
          {car.rig.interior !== false && (
            <button
              type="button"
              onClick={() => act(setInterior)(true)}
              className="h-11 w-full cursor-pointer rounded-full border border-white/15 text-xs text-ink/80 transition-colors hover:border-accent hover:text-ink"
            >
              Step inside
            </button>
          )}

          <button
            type="button"
            role="switch"
            aria-checked={headlights}
            onClick={() => act(toggleHeadlights)()}
            className="flex h-11 w-full cursor-pointer items-center justify-between"
          >
            <span className="label">Headlights</span>
            <span className={`relative h-6 w-11 rounded-full transition-colors ${headlights ? 'bg-accent' : 'bg-white/15'}`}>
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-[left] ${headlights ? 'left-[1.375rem]' : 'left-0.5'}`}
              />
            </span>
          </button>
        </motion.div>
      </div>
    </motion.aside>
  )
}

function Section({ title, children }) {
  return (
    <motion.section variants={RISE}>
      <h3 className="label mb-2.5">{title}</h3>
      {children}
    </motion.section>
  )
}

/** One line per part: its name and current option, then a row of small swatches. */
export function PartRow({ kind, value, onPick }) {
  const { label, options } = PARTS[kind]
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="label min-w-0 truncate" title={options[value].label}>
        {label}
      </span>
      <div className="flex shrink-0">
        {Object.entries(options).map(([id, option]) => {
          const active = id === value
          return (
            <button
              key={id}
              type="button"
              title={option.label}
              aria-label={`${label}: ${option.label}`}
              aria-pressed={active}
              onClick={() => onPick(id)}
              className="grid h-9 w-8 cursor-pointer place-items-center md:h-8 md:w-7"
            >
              <span
                className={`relative h-5 w-5 overflow-hidden rounded-full border outline outline-1 outline-offset-2 transition-[outline-color,transform] ${
                  active ? 'border-white/60 outline-accent' : 'scale-90 border-white/25 outline-transparent hover:scale-100'
                }`}
                style={{ background: option.color ?? 'transparent' }}
              >
                {!option.color && <span className="absolute left-1/2 top-[-2px] h-6 w-px -translate-x-1/2 rotate-45 bg-white/60" />}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Chips({ options, value, onPick }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {Object.entries(options).map(([id, option]) => {
        const active = id === value
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            onClick={() => onPick(id)}
            className={`h-9 cursor-pointer rounded-full border px-3.5 text-xs transition-colors ${
              active ? 'border-accent text-ink' : 'border-white/15 text-ink/60 hover:border-white/40 hover:text-ink'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
