import { motion } from 'motion/react'
import { useProgress } from '@react-three/drei'
import { useGarage } from '../store/useGarage'
import { audio } from '../audio/audio'

const WORDMARK = 'THERION'.split('')

/** Wordmark reveal, load progress, and the one click that unlocks audio. */
export function Intro() {
  const { progress, active } = useProgress()
  const loaded = progress >= 100 && !active
  const enter = useGarage((s) => s.enter)

  const start = () => {
    audio.init(useGarage.getState().muted) // must happen inside a user gesture
    enter()
  }

  return (
    <motion.div
      className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-base px-6"
      exit={{ opacity: 0 }}
      transition={{ duration: 1.1, ease: 'easeInOut' }}
    >
      <h1 className="flex pl-[0.5em] text-4xl font-semibold tracking-[0.5em] md:text-6xl" aria-label="Therion">
        {WORDMARK.map((letter, index) => (
          <motion.span
            key={index}
            aria-hidden
            initial={{ opacity: 0, y: 18, filter: 'blur(8px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ delay: 0.15 + index * 0.09, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          >
            {letter}
          </motion.span>
        ))}
      </h1>

      <motion.p
        className="label mt-4"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1, duration: 0.8 }}
      >
        Garage
      </motion.p>

      <div className="mt-14 flex h-14 w-64 flex-col items-center justify-center">
        {loaded ? (
          <motion.button
            type="button"
            onClick={start}
            className="glass h-12 cursor-pointer rounded-full px-8 text-xs font-medium uppercase tracking-[0.25em] transition-colors hover:border-accent hover:text-accent"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            Enter the garage
          </motion.button>
        ) : (
          <>
            <div className="h-px w-full bg-white/15">
              <div
                className="h-px bg-accent transition-[width] duration-300"
                style={{ width: `${Math.round(progress)}%` }}
              />
            </div>
            <p className="label mt-3 tabular-nums">Loading {Math.round(progress)}%</p>
          </>
        )}
      </div>

      <p className="label absolute bottom-[max(env(safe-area-inset-bottom),1.5rem)] opacity-70">Sound on for the full experience</p>
    </motion.div>
  )
}
