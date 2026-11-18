import { motion } from 'motion/react'
import { useProgress } from '@react-three/drei'
import { useGarage } from '../store/useGarage'
import { CAR_BY_ID } from '../data/cars'

/**
 * Shown only while the garage door is held shut for a model that is still
 * downloading (the director waits 300 ms before asking for it): the car's
 * name and a hairline progress bar under the door.
 */
export function StageLoader() {
  const car = useGarage((s) => CAR_BY_ID[s.stageId])
  const progress = useProgress((s) => s.progress)

  return (
    <motion.div
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute inset-x-0 top-[58%] z-10 mx-auto flex w-64 flex-col items-center gap-3 text-center"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
    >
      <span className="label">Bringing out the</span>
      <span className="text-sm text-ink/80">
        {car.brand} {car.model}
      </span>
      <span className="relative h-px w-full overflow-hidden bg-white/10">
        <motion.span
          className="absolute inset-y-0 left-0 bg-accent"
          animate={{ width: `${Math.max(progress, 6)}%` }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
        />
      </span>
    </motion.div>
  )
}
