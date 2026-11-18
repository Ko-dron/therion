import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { useGarage } from '../store/useGarage'
import { CAR_BY_ID } from '../data/cars'
import { THEMES } from '../data/themes'
import { anim, palette } from '../director/anim'

/**
 * Studio lighting. The car is lit by an environment made of virtual light
 * panels (long strips give the clean reflections that sweep across the paint).
 * The whole rig is dimmed by `anim.lights`, so the garage really starts dark.
 */
export function Lighting() {
  const collection = useGarage((s) => CAR_BY_ID[s.stageId].collection)
  const theme = THEMES[collection]
  const target = useMemo(
    () => ({ light: new THREE.Color(theme.light), accent: new THREE.Color(theme.accent) }),
    [theme],
  )
  const overhead = useRef(null)
  const doorGlow = useRef(null)

  useFrame((state, delta) => {
    const blend = 1 - Math.exp(-delta * 3)
    palette.light.lerp(target.light, blend)
    palette.accent.lerp(target.accent, blend)

    state.scene.environmentIntensity = 0.012 + anim.lights * 0.7
    overhead.current.intensity = anim.lights * 90
    overhead.current.color.copy(palette.light)
    doorGlow.current.intensity = anim.strips * 3.5
    doorGlow.current.color.copy(palette.accent)
  })

  return (
    <>
      <spotLight ref={overhead} position={[0, 5, 2]} angle={1.1} penumbra={1} decay={1.6} intensity={0} />
      <pointLight ref={doorGlow} position={[0, 0.5, -6.5]} distance={9} decay={1.8} intensity={0} />

      {/* Re-rendered once whenever the collection (and so the light colour) changes. */}
      <Environment resolution={256} frames={1}>
        {[-8, -4, 0, 4, 8].map((z) => (
          <Lightformer
            key={z}
            form="rect"
            color={theme.light}
            intensity={3.4}
            position={[0, 5, z]}
            rotation-x={Math.PI / 2}
            scale={[10, 0.5, 1]}
          />
        ))}
        <Lightformer form="rect" color={theme.light} intensity={0.08} position={[0, 7, 0]} rotation-x={Math.PI / 2} scale={[16, 16, 1]} />
        <Lightformer form="rect" color={theme.light} intensity={2} position={[-7, 1.6, 0]} rotation-y={Math.PI / 2} scale={[16, 1, 1]} />
        <Lightformer form="rect" color={theme.light} intensity={2} position={[7, 1.6, 0]} rotation-y={-Math.PI / 2} scale={[16, 1, 1]} />
        <Lightformer form="rect" color={theme.light} intensity={0.8} position={[0, 2.5, 10]} rotation-y={Math.PI} scale={[8, 3, 1]} />
        <Lightformer form="rect" color={theme.accent} intensity={1.4} position={[0, 1.2, -9]} scale={[6, 0.4, 1]} />
      </Environment>
    </>
  )
}
