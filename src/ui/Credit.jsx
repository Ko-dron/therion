import { motion } from 'motion/react'
import { CAR_BY_ID } from '../data/cars'
import { useGarage } from '../store/useGarage'

/** Attribution for the model on stage (required by its Creative Commons licence). */
export function Credit() {
  const stageId = useGarage((s) => s.stageId)
  return (
    <motion.p
      className="pointer-events-none absolute bottom-3 right-8 z-10 hidden text-[0.625rem] tracking-wide text-ink/35 desk:block"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {CAR_BY_ID[stageId].credit}
    </motion.p>
  )
}
