import { motion } from 'motion/react'
import { useGarage } from '../store/useGarage'
import { COLLECTION_ORDER, THEMES } from '../data/themes'
import { TIERS } from '../data/config'
import { audio } from '../audio/audio'

/** Wordmark, collection tabs, quality tier, hand control and mute. */
export function TopBar() {
  const browse = useGarage((s) => s.browse)
  const setBrowse = useGarage((s) => s.setBrowse)
  const muted = useGarage((s) => s.muted)
  const toggleMute = useGarage((s) => s.toggleMute)
  const quality = useGarage((s) => s.quality)
  const qualityMode = useGarage((s) => s.qualityMode)
  const cycleQuality = useGarage((s) => s.cycleQuality)

  const garage = useGarage((s) => s.film === 'done')
  const hands = useGarage((s) => s.hands)
  const setHands = useGarage((s) => s.setHands)

  const tierLabel = TIERS[quality].label
  const qualityText = qualityMode === 'auto' ? `Auto · ${tierLabel}` : tierLabel

  return (
    <motion.header
      className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 pt-[max(env(safe-area-inset-top),0.75rem)] md:px-8 md:pt-5"
      initial={{ opacity: 0, y: -16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="text-sm font-semibold tracking-[0.45em] md:w-56 desk:w-72">THERION</div>

      <nav
        aria-label="Collections"
        className="glass pointer-events-auto order-last flex w-full rounded-full p-1 md:order-none md:w-auto"
      >
        {COLLECTION_ORDER.map((id) => {
          const active = id === browse
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                audio.tick()
                setBrowse(id)
              }}
              className={`relative h-9 flex-1 cursor-pointer rounded-full px-4 text-[0.6875rem] font-medium uppercase tracking-[0.18em] transition-colors md:flex-none md:px-5 ${
                active ? 'text-ink' : 'text-ink/55 hover:text-ink'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="tab-pill"
                  className="absolute inset-0 rounded-full bg-white/12"
                  transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                />
              )}
              <span className="relative">{THEMES[id].label}</span>
            </button>
          )
        })}
      </nav>

      <div className="pointer-events-auto flex items-center justify-end gap-2 md:min-w-56 desk:w-72">
        <button
          type="button"
          onClick={cycleQuality}
          title="Render quality (click to change)"
          aria-label={`Render quality: ${qualityText}. Click to change.`}
          className="glass h-11 cursor-pointer rounded-full px-4 text-[0.6875rem] font-medium uppercase tracking-[0.16em] text-ink/75 transition-colors hover:text-ink"
        >
          {qualityText}
        </button>
        {garage && (
          <button
            type="button"
            onClick={() => {
              audio.tick()
              setHands(!hands)
            }}
            title={hands ? 'Turn hand control off' : 'Steer with your hand (uses the camera)'}
            aria-label="Hand control"
            aria-pressed={hands}
            className={`glass grid h-11 w-11 cursor-pointer place-items-center rounded-full transition-colors ${
              hands ? 'border-accent! text-accent' : 'text-ink/75 hover:text-ink'
            }`}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M8 12.5V5.75a1.5 1.5 0 013 0V11m0-6.75a1.5 1.5 0 013 0V11m0-4.75a1.5 1.5 0 013 0V12m0-2.75a1.5 1.5 0 013 0V15a6.5 6.5 0 01-6.5 6.5h-1a6.5 6.5 0 01-5.2-2.6L3.6 14.8a1.55 1.55 0 012.4-1.95L8 15" />
            </svg>
          </button>
        )}
        <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
          aria-pressed={muted}
          className="glass grid h-11 w-11 cursor-pointer place-items-center rounded-full text-ink/75 transition-colors hover:text-ink"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
            {muted ? <path d="M16 9.5l5 5m0-5l-5 5" /> : <path d="M15.5 9a4.2 4.2 0 010 6M18 6.5a7.8 7.8 0 010 11" />}
          </svg>
        </button>
      </div>
    </motion.header>
  )
}
