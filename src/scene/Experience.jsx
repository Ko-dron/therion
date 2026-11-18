import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { useGarage } from '../store/useGarage'
import { TIERS } from '../data/config'
import { CameraRig } from './CameraRig'
import { Lighting } from './Lighting'
import { Garage } from './Garage'
import { Car } from './Car'
import { Effects } from './Effects'

const BACKDROP = '#050505'

/** The one persistent 3D canvas behind every screen. */
export function Experience() {
  const quality = useGarage((s) => s.quality)
  const auto = useGarage((s) => s.qualityMode === 'auto')
  const stepQuality = useGarage((s) => s.stepQuality)
  const tier = TIERS[quality]

  return (
    <Canvas
      flat
      dpr={tier.dpr}
      camera={{ fov: 42, near: 0.1, far: 120, position: [0, 1.6, 9.5] }}
      gl={{ antialias: false, stencil: false, powerPreference: 'high-performance' }}
    >
      <color attach="background" args={[BACKDROP]} />
      <fogExp2 attach="fog" args={[BACKDROP, 0.028]} />

      <Suspense fallback={null}>
        <Lighting />
        <Garage tier={tier} />
        <Car tier={tier} />
      </Suspense>

      <CameraRig />
      <Effects tier={tier} />

      {auto && (
        <PerformanceMonitor
          flipflops={3}
          onDecline={() => stepQuality(-1)}
          onIncline={() => stepQuality(1)}
          onFallback={() => stepQuality(-1)}
        />
      )}
    </Canvas>
  )
}
