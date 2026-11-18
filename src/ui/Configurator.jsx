import { useState } from 'react'
import { motion } from 'motion/react'
import { useGarage } from '../store/useGarage'
import { CAR_BY_ID } from '../data/cars'
import { FINISHES, PAINTS, PART_KINDS, PARTS, VIEWS } from '../data/config'
import { audio } from '../audio/audio'

/**
 * Paint, finish, camera views and headlights. A glass panel on the right on
 * tablet and desktop; a collapsible bottom sheet on phones.
 */
export function Configurator() {
  const [open, setOpen] = useState(false) // phone sheet
  const car = useGarage((s) => CAR_BY_ID[s.stageId])
  const config = useGarage((s) => s.configs[s.stageId])
  const view = useGarage((s) => s.view)
  const headlights = useGarage((s) => s.headlights)
  const { setPaint, setFinish, setPart, setView, setInterior, toggleHeadlights } = useGarage.getState()
  // Leather is only offered on cars you can sit in.
  const kinds = PART_KINDS.filter((kind) => car.rig[kind] && (kind !== 'leather' || car.rig.interior !== false))

  // The car's signature colour leads the palette.
  const paints = [
    { name: 'Signature', hex: car.paint },
    ...PAINTS.filter((paint) => paint.hex.toLowerCase() !== car.paint.toLowerCase()),
  ]
  const act = (fn) => (value) => {
    audio.tick()
    fn(value)
  }

  return (
    <motion.aside
      aria-label="Configurator"
      className="glass absolute inset-x-0 bottom-0 z-20 rounded-t-2xl px-5 pb-[max(env(safe-area-inset-bottom),0.75rem)] md:inset-x-auto md:bottom-auto md:right-8 md:top-1/2 md:w-64 md:-translate-y-1/2 md:rounded-2xl md:p-5 desk:w-72"
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 24 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
    >
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex h-12 w-full cursor-pointer items-center justify-between md:hidden"
      >
        <span className="label text-ink!">Configure</span>
        <span className="flex items-center gap-3">
          <span className="h-4 w-4 rounded-full border border-white/30" style={{ background: config.paint }} />
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className={`transition-transform ${open ? 'rotate-180' : ''}`}
            aria-hidden
          >
            <path d="M5 15l7-7 7 7" />
          </svg>
        </span>
      </button>

      <div
        className={`${open ? 'block' : 'hidden'} no-scrollbar max-h-[55dvh] space-y-5 overflow-y-auto pb-3 md:block md:max-h-[calc(100dvh-12rem)] md:pb-0`}
      >
        <Section title="Paint">
          <div className="no-scrollbar -mx-5 flex gap-1 overflow-x-auto px-5 md:mx-0 md:grid md:grid-cols-5 md:gap-2 md:overflow-visible md:px-0">
            {paints.map((paint) => {
              const active = paint.hex.toLowerCase() === config.paint.toLowerCase()
              return (
                <button
                  key={paint.hex}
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
                </button>
              )
            })}
          </div>
        </Section>

        <Section title="Finish">
          <Chips options={FINISHES} value={config.finish} onPick={act(setFinish)} />
        </Section>

        {kinds.length > 0 && (
          <section className="space-y-1">
            {kinds.map((kind) => (
              <PartRow
                key={kind}
                kind={kind}
                value={config[kind]}
                onPick={(option) => {
                  audio.tick()
                  setPart(kind, option)
                  // Show the part being changed: the wheel close-up, or the cabin for leather.
                  const { view: partView } = PARTS[kind]
                  if (partView && view !== partView) setView(partView)
                  if (!partView && option !== 'factory') setInterior(true)
                }}
              />
            ))}
          </section>
        )}

        <Section title="View">
          <Chips options={VIEWS} value={view} onPick={act(setView)} />
        </Section>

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
      </div>
    </motion.aside>
  )
}

function Section({ title, children }) {
  return (
    <section>
      <h3 className="label mb-2.5">{title}</h3>
      {children}
    </section>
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
