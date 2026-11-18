import { useEffect, useRef } from 'react'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import { motion } from 'motion/react'
import { useGarage } from '../store/useGarage'
import { CARS, CAR_BY_ID, HERO_CAR_ID } from '../data/cars'
import { FILM } from '../data/config'
import { COLLECTION_ORDER } from '../data/themes'
import { filmCamera } from '../director/director'
import { audio } from '../audio/audio'

/** Captions, one per FILM shot (written for the hero car). */
const CAPTIONS = {
  glide: { title: 'Built low and wide', body: 'A long bonnet, a short tail and a stance that leans forward even standing still.' },
  roof: { title: 'Every line has a job', body: 'Air is guided over the roof and down the flanks to the rear deck.' },
  headlight: { title: 'Eyes forward', body: 'LED headlights with the twin daytime light signature.' },
  rim: { title: 'Where it meets the road', body: 'Wheels, tyres and brakes: the only parts that touch the tarmac.' },
  badge: { title: 'Signed at the back', body: 'The roundel and the M badge, set into a tail that ends sharp and clean.' },
}
const COUNT_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six']
const FADE = 0.045 // scroll distance over which a caption fades in or out

const HERO = CAR_BY_ID[HERO_CAR_ID]
const SPECS = [
  { label: 'Power', value: HERO.specs.power, unit: 'hp', decimals: 0 },
  { label: '0–100 km/h', value: HERO.specs.sprint, unit: 's', decimals: 1 },
  { label: 'Top speed', value: HERO.specs.top, unit: 'km/h', decimals: 0 },
]

/** The span of scroll during which the camera rests on shot `index`. */
function holdWindow(index) {
  const { shots, hold } = FILM
  const at = shots[index].at
  const before = index > 0 ? (at - shots[index - 1].at) * hold : 0
  const after = index < shots.length - 1 ? (shots[index + 1].at - at) * hold : 0
  return [at - before, at + after]
}

function visibility(progress, index) {
  const [start, end] = holdWindow(index)
  const outside = Math.max(start - progress, progress - end, 0)
  return Math.max(0, 1 - outside / FADE)
}

/**
 * The landing film, after the first reveal. Scrolling (wheel, touch, keys)
 * drives the camera from shot to shot while captions and specs come and go.
 * Skip, Esc or the button at the end hand over to the garage.
 */
export function Film() {
  const scroller = useRef(null)
  const track = useRef(null)
  const captions = useRef({})
  const numbers = useRef([])
  const bar = useRef(null)
  const hint = useRef(null)
  const finale = useRef(null)
  const setFilm = useGarage((s) => s.setFilm)
  const car = HERO
  const specs = SPECS

  useEffect(() => {
    const ids = FILM.shots.map((shot) => shot.id)
    const specsIndex = ids.indexOf('specs')
    const [specsStart] = holdWindow(specsIndex)

    const update = (progress) => {
      filmCamera(progress)
      ids.forEach((id, index) => {
        const element = captions.current[id]
        if (!element) return
        const shown = visibility(progress, index)
        element.style.opacity = shown
        element.style.transform = `translateY(${(1 - shown) * 14}px)`
        element.style.visibility = shown > 0 ? 'visible' : 'hidden'
      })
      // Specs count up as the camera pulls back to the profile shot.
      const count = Math.min(Math.max((progress - (specsStart - 0.07)) / 0.07, 0), 1)
      numbers.current.forEach((element, index) => {
        if (element) element.textContent = (specs[index].value * count).toFixed(specs[index].decimals)
      })
      bar.current.style.transform = `scaleX(${progress})`
      hint.current.style.opacity = Math.max(0, 1 - progress / 0.04)
      finale.current.style.pointerEvents = progress > 0.95 ? 'auto' : 'none'
    }

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const lenis = new Lenis({
      wrapper: scroller.current,
      content: track.current,
      autoRaf: true,
      smoothWheel: !reduced,
      syncTouch: !reduced,
      lerp: 0.075,
    })
    lenis.on('scroll', () => update(lenis.progress))
    update(0)
    scroller.current.focus({ preventScroll: true })

    const onKey = (event) => event.key === 'Escape' && setFilm('done')
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      lenis.destroy()
    }
  }, [setFilm, specs])

  const finish = () => {
    audio.tick()
    setFilm('done')
  }

  // Layered under the top bar (z-20), so mute and quality stay usable.
  return (
    <motion.div
      className="absolute inset-0 z-[15]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.8 }}
    >
      {/* The scroll surface: transparent, so the scene shows through. */}
      <div
        ref={scroller}
        tabIndex={-1}
        aria-label="Landing film. Scroll to move through it."
        className="no-scrollbar absolute inset-0 overflow-y-auto outline-none"
      >
        <div ref={track} className="h-[800vh]" />
      </div>

      <div className="pointer-events-none absolute inset-0">
        {/* Shade under the captions, so they read over bright paint. */}
        <div className="absolute inset-x-0 bottom-0 h-[55%] bg-linear-to-t from-black/80 via-black/35 to-transparent" />

        {/* Opening title */}
        <div
          ref={(element) => {
            captions.current.open = element
          }}
          className="absolute inset-x-0 top-[16vh] text-center"
        >
          <p className="label text-accent!">{car.brand}</p>
          <h2 className="display mt-2 text-[clamp(2.4rem,7vw,5.5rem)] leading-[0.95]">{car.model}</h2>
        </div>

        {Object.entries(CAPTIONS).map(([id, caption]) => (
          <div
            key={id}
            ref={(element) => {
              captions.current[id] = element
            }}
            className="absolute bottom-24 left-4 max-w-[min(26rem,88vw)] md:bottom-16 md:left-10"
            style={{ opacity: 0, visibility: 'hidden' }}
          >
            <h3 className="display text-[clamp(1.9rem,4vw,3.2rem)] leading-none">{caption.title}</h3>
            <p className="mt-3 text-sm leading-relaxed text-ink/85 [text-shadow:0_1px_12px_rgb(0_0_0/0.8)] md:text-base">
              {caption.body}
            </p>
          </div>
        ))}

        {/* Specs over the profile shot */}
        <div
          ref={(element) => {
            captions.current.specs = element
          }}
          className="absolute inset-x-4 bottom-24 md:inset-x-auto md:bottom-16 md:left-10"
          style={{ opacity: 0, visibility: 'hidden' }}
        >
          <p className="label text-accent!">
            {car.brand} {car.model}
          </p>
          <dl className="mt-4 flex gap-7 md:gap-12">
            {specs.map((spec, index) => (
              <div key={spec.label}>
                <dt className="label">{spec.label}</dt>
                <dd className="mt-1 text-3xl font-medium tabular-nums md:text-5xl">
                  <span
                    ref={(element) => {
                      numbers.current[index] = element
                    }}
                  >
                    0
                  </span>
                  <span className="ml-1 text-xs font-normal text-ink/55 md:text-sm">{spec.unit}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {/* The way into the garage, at the end of the film */}
        <div
          ref={(element) => {
            captions.current.end = element
            finale.current = element
          }}
          className="absolute inset-x-0 top-[20vh] flex flex-col items-center text-center"
          style={{ opacity: 0, visibility: 'hidden' }}
        >
          <p className="label">{CARS.length} cars. {COUNT_WORDS[COLLECTION_ORDER.length]} collections.</p>
          <button
            type="button"
            onClick={finish}
            className="glass mt-5 h-12 cursor-pointer rounded-full px-8 text-xs font-medium uppercase tracking-[0.25em] transition-colors hover:border-accent hover:text-accent"
          >
            Enter the garage
          </button>
        </div>

        {/* Scroll hint */}
        <div ref={hint} className="absolute inset-x-0 bottom-[max(env(safe-area-inset-bottom),2rem)] flex flex-col items-center gap-2">
          <span className="label">Scroll to explore</span>
          <motion.svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="text-accent"
            animate={{ y: [0, 6, 0] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
            aria-hidden
          >
            <path d="M6 9l6 6 6-6" />
          </motion.svg>
        </div>
      </div>

      {/* Progress and skip */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-white/10">
        <div ref={bar} className="h-full origin-left bg-accent" style={{ transform: 'scaleX(0)' }} />
      </div>
      <button
        type="button"
        onClick={finish}
        className="glass absolute bottom-[max(env(safe-area-inset-bottom),1.25rem)] right-4 h-11 cursor-pointer rounded-full px-5 text-xs text-ink/80 transition-colors hover:border-accent hover:text-ink md:bottom-10 md:right-8"
      >
        Skip
      </button>
    </motion.div>
  )
}
