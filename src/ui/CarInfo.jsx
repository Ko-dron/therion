import { useEffect, useRef } from 'react'
import { animate, motion } from 'motion/react'
import { useGarage } from '../store/useGarage'
import { CAR_BY_ID } from '../data/cars'
import { THEMES } from '../data/themes'

/** Brand, car name (letter by letter) and specs that count up. */
export function CarInfo() {
  const car = useGarage((s) => CAR_BY_ID[s.stageId])
  const { duration, stagger, ease } = THEMES[car.collection].motion
  const words = car.model.split(' ')
  let letterIndex = 0

  return (
    <motion.section
      aria-label={`${car.brand} ${car.model}`}
      className="pointer-events-none absolute bottom-20 left-4 z-10 max-w-[92vw] md:bottom-10 md:left-8 md:max-w-[58vw] desk:max-w-[46vw]"
      exit={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.35 }}
    >
      <motion.p
        className="label text-accent!"
        initial={{ opacity: 0, x: -12 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration, ease }}
      >
        {car.brand}
      </motion.p>

      <h2 className="display mt-1 text-[clamp(2rem,min(5.2vw,9.5vh),4.75rem)] leading-[0.95]" aria-label={car.model}>
        {words.map((word, wordIndex) => (
          <span key={wordIndex} className="mr-[0.22em] inline-block whitespace-nowrap" aria-hidden>
            {word.split('').map((letter) => {
              const delay = 0.1 + letterIndex++ * stagger
              return (
                <motion.span
                  key={delay}
                  className="inline-block"
                  initial={{ opacity: 0, y: '0.35em' }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay, duration, ease }}
                >
                  {letter}
                </motion.span>
              )
            })}
          </span>
        ))}
      </h2>

      <motion.dl
        className="mt-4 flex gap-6 md:mt-6 md:gap-10"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.35, duration, ease }}
      >
        <Spec label="Power" value={car.specs.power} unit="hp" duration={duration} />
        <Spec label="0–100 km/h" value={car.specs.sprint} unit="s" decimals={1} duration={duration} />
        <Spec label="Top speed" value={car.specs.top} unit="km/h" duration={duration} />
      </motion.dl>
    </motion.section>
  )
}

function Spec({ label, value, unit, decimals = 0, duration }) {
  const number = useRef(null)

  useEffect(() => {
    const controls = animate(0, value, {
      delay: 0.4,
      duration: duration + 0.6,
      ease: 'easeOut',
      onUpdate: (latest) => {
        if (number.current) number.current.textContent = latest.toFixed(decimals)
      },
    })
    return () => controls.stop()
  }, [value, decimals, duration])

  return (
    <div>
      <dt className="label">{label}</dt>
      <dd className="mt-1 text-xl font-medium tabular-nums md:text-2xl">
        <span ref={number}>{(0).toFixed(decimals)}</span>
        <span className="ml-1 text-xs font-normal text-ink/55">{unit}</span>
      </dd>
    </div>
  )
}
