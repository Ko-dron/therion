import { useEffect } from 'react'
import { motion } from 'motion/react'
import { useGarage } from '../store/useGarage'
import { audio } from '../audio/audio'
import { CAR_BY_ID } from '../data/cars'
import { PartRow } from './Configurator'

/** Shown while the visitor sits in the driver's seat: a hint, the leather choice and the way out. */
export function InteriorBar() {
  const setInterior = useGarage((s) => s.setInterior)
  const setPart = useGarage((s) => s.setPart)
  // The current leather, if this car's leather can be changed.
  const leather = useGarage((s) => (CAR_BY_ID[s.stageId].rig.leather ? s.configs[s.stageId].leather : null))

  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && setInterior(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setInterior])

  return (
    <motion.div
      className="glass absolute bottom-[max(env(safe-area-inset-bottom),1.5rem)] left-1/2 z-20 flex -translate-x-1/2 items-center gap-4 rounded-full py-1.5 pl-5 pr-1.5"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 16 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      <span className="label hidden whitespace-nowrap sm:inline">Drag to look around</span>
      {leather && (
        <div className="w-60 border-white/10 sm:border-l sm:pl-4">
          <PartRow
            kind="leather"
            value={leather}
            onPick={(option) => {
              audio.tick()
              setPart('leather', option)
            }}
          />
        </div>
      )}
      <button
        type="button"
        onClick={() => {
          audio.tick()
          setInterior(false)
        }}
        className="h-11 cursor-pointer rounded-full border border-white/20 px-5 text-xs text-ink transition-colors hover:border-accent"
      >
        Exit
      </button>
    </motion.div>
  )
}
