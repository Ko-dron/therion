import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { useGarage } from '../store/useGarage'
import { anim, camPosition, EYE_RADIUS, rig } from '../director/anim'

const IDLE_BEFORE_AUTOROTATE = 7000 // ms

/**
 * While `anim.camLocked` the director flies the camera (reveal, swaps, preset
 * views). Otherwise the visitor orbits freely, and the car slowly auto-rotates
 * after a few idle seconds.
 */
export function CameraRig() {
  const controls = useRef(null)
  const camera = useThree((state) => state.camera)
  const size = useThree((state) => state.size)
  const interior = useGarage((s) => s.interior)

  useEffect(() => {
    rig.camera = camera
    return () => {
      rig.camera = null
    }
  }, [camera])

  useEffect(() => {
    rig.aspect = size.width / size.height
  }, [size])

  useFrame(() => {
    const orbit = controls.current
    if (!orbit) return
    rig.controls = orbit

    if (anim.camLocked) {
      orbit.enabled = false
      orbit.autoRotate = false
      camPosition(anim.cam, camera.position)
      orbit.target.set(anim.cam.tx, anim.cam.ty, anim.cam.tz)
      camera.lookAt(orbit.target)
      if (camera.fov !== anim.cam.fov) {
        camera.fov = anim.cam.fov
        camera.updateProjectionMatrix()
      }
      return
    }

    orbit.enabled = true
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    orbit.autoRotate = !interior && !reducedMotion && performance.now() - anim.lastInput > IDLE_BEFORE_AUTOROTATE
  })

  const touch = () => {
    anim.lastInput = performance.now()
  }

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      // Inside, the camera orbits a hair's width from the eye point, which reads
      // as turning your head; the drag is reversed so the cabin follows the hand.
      enableZoom={!interior}
      rotateSpeed={interior ? -0.45 : 1}
      minDistance={interior ? EYE_RADIUS : 2.2}
      maxDistance={interior ? EYE_RADIUS : 16}
      minPolarAngle={interior ? 0.9 : 0.1}
      maxPolarAngle={interior ? 2.1 : 1.54}
      autoRotateSpeed={0.5}
      onStart={touch}
      onEnd={touch}
    />
  )
}
