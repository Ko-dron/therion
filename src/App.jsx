import { useEffect } from 'react'
import { AnimatePresence } from 'motion/react'
import { useGarage } from './store/useGarage'
import { CAR_BY_ID } from './data/cars'
import { initDirector } from './director/director'
import { Experience } from './scene/Experience'
import { Intro } from './ui/Intro'
import { TopBar } from './ui/TopBar'
import { CarList } from './ui/CarList'
import { CarInfo } from './ui/CarInfo'
import { Configurator } from './ui/Configurator'
import { Credit } from './ui/Credit'
import { InteriorBar } from './ui/InteriorBar'
import { Film } from './ui/Film'
import { GesturePanel } from './ui/GesturePanel'
import { HandControl } from './ui/HandControl'
import { StageLoader } from './ui/StageLoader'

export default function App() {
  const entered = useGarage((s) => s.entered)
  const uiReady = useGarage((s) => s.uiReady)
  const ready = useGarage((s) => s.stage === 'ready')
  const stageId = useGarage((s) => s.stageId)
  const interior = useGarage((s) => s.interior)
  const film = useGarage((s) => s.film)
  const loading = useGarage((s) => s.loading)
  const hands = useGarage((s) => s.hands)
  const assigning = useGarage((s) => s.assigning)
  const garage = film === 'done' // the garage UI waits until the landing film is over
  const collection = useGarage((s) => CAR_BY_ID[s.selectedId].collection)

  useEffect(() => initDirector(), [])

  // The whole interface re-themes to the selected car's collection.
  useEffect(() => {
    document.documentElement.dataset.theme = collection
  }, [collection])

  return (
    <div className="relative h-full w-full select-none overflow-hidden bg-black">
      <div className="absolute inset-0">
        <Experience />
      </div>

      <AnimatePresence>
        {uiReady && <TopBar key="top-bar" />}
        {film === 'playing' && <Film key="film" />}
        {garage && uiReady && !interior && !assigning && <CarList key="car-list" />}
        {garage && ready && !interior && !assigning && <CarInfo key={`info-${stageId}`} />}
        {garage && ready && !interior && !assigning && <Configurator key="configurator" />}
        {garage && ready && interior && !assigning && <InteriorBar key="interior-bar" />}
        {garage && hands && <HandControl key="hand-control" />}
        {garage && assigning && <GesturePanel key="gesture-panel" />}
        {garage && loading && <StageLoader key="stage-loader" />}
        {uiReady && <Credit key="credit" />}
        {!entered && <Intro key="intro" />}
      </AnimatePresence>
    </div>
  )
}
