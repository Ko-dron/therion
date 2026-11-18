import { useEffect, useRef } from 'react'
import { motion } from 'motion/react'
import { useGarage } from '../store/useGarage'
import { CARS } from '../data/cars'
import { audio } from '../audio/audio'
import { preloadCar } from '../director/director'

/**
 * Cars in the collection being browsed. A vertical list on the left on
 * desktop (it scrolls when a collection is taller than the space above the
 * car name); a swipeable strip under the top bar on tablet and phone.
 */
export function CarList() {
  const browse = useGarage((s) => s.browse)
  const selectedId = useGarage((s) => s.selectedId)
  const selectCar = useGarage((s) => s.selectCar)
  const cars = CARS.filter((car) => car.collection === browse)
  const list = useRef(null)
  const activeButton = useRef(null)

  // Keep the selected car in view in a long list. Scrolls only the list
  // (scrollIntoView would also nudge the clipped page around it).
  useEffect(() => {
    const nav = list.current
    const button = activeButton.current
    if (!nav || !button) return
    const into = (start, size, view, scroll) => {
      if (start < scroll) return start
      if (start + size > scroll + view) return start + size - view
      return scroll
    }
    nav.scrollTo({
      top: into(button.offsetTop, button.offsetHeight, nav.clientHeight, nav.scrollTop),
      left: into(button.offsetLeft - 16, button.offsetWidth + 32, nav.clientWidth, nav.scrollLeft),
      behavior: 'smooth',
    })
  }, [selectedId, browse])

  return (
    <motion.nav
      ref={list}
      aria-label="Cars"
      className="no-scrollbar absolute inset-x-0 top-28 z-10 flex snap-x gap-2 overflow-x-auto px-4 md:top-20 md:px-8 desk:inset-x-auto desk:left-8 desk:top-28 desk:w-60 desk:max-h-[calc(100dvh-24rem)] desk:flex-col desk:gap-1 desk:overflow-y-auto desk:overflow-x-hidden desk:px-0"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.8, delay: 0.15 }}
    >
      {cars.map((car) => {
        const active = car.id === selectedId
        return (
          <button
            key={car.id}
            ref={active ? activeButton : null}
            type="button"
            aria-pressed={active}
            // Start fetching on hover, focus or touch, so the model is often
            // ready by the time the old car has backed into the bay.
            onPointerEnter={() => preloadCar(car.id)}
            onPointerDown={() => preloadCar(car.id)}
            onFocus={() => preloadCar(car.id)}
            onClick={() => {
              if (active) return
              audio.tick()
              selectCar(car.id)
            }}
            className={`group relative flex min-h-11 shrink-0 cursor-pointer snap-start flex-col justify-center rounded-full px-4 py-1.5 text-left transition-colors desk:rounded-none desk:py-2 desk:pl-5 ${
              active ? 'glass desk:border-transparent desk:bg-transparent desk:backdrop-blur-none' : ''
            }`}
          >
            <span
              className={`absolute left-0 top-1/2 hidden h-7 w-px -translate-y-1/2 transition-colors desk:block ${
                active ? 'bg-accent' : 'bg-white/15 group-hover:bg-white/40'
              }`}
            />
            <span className={`label transition-colors ${active ? 'text-accent!' : ''}`}>{car.brand}</span>
            <span
              className={`whitespace-nowrap text-sm transition-colors ${
                active ? 'text-ink' : 'text-ink/55 group-hover:text-ink'
              }`}
            >
              {car.model}
            </span>
          </button>
        )
      })}
    </motion.nav>
  )
}
