import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { useGarage } from '../store/useGarage'
import { anim, camPosition, EYE_RADIUS, rig } from '../director/anim'

const IDLE_BEFORE_AUTOROTATE = 7000 // ms
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
const offset = new THREE.Vector3()
const spherical = new THREE.Spherical()

const AXES = ['turn', 'tilt', 'zoom']
const speed = { turn: 0, tilt: 0, zoom: 0 }
const step = { turn: 0, tilt: 0, zoom: 0 }

function stopHand() {
  for (const axis of AXES) anim.hand[axis] = speed[axis] = 0
}

/**
 * Ease waiting hand-control movement into the camera. Hand readings arrive
 * only some 5 to 15 times a second, so each axis follows on a critically
 * damped spring that takes about one reading to catch up: the camera glides at
 * an even speed instead of surging with every reading.
 */
function applyHand(camera, orbit, interior, delta) {
  const { hand } = anim
  const busy = AXES.some((axis) => Math.abs(hand[axis]) > 1e-4 || Math.abs(speed[axis]) > 1e-3)
  if (!busy) return stopHand()
  const omega = 2 / THREE.MathUtils.clamp(hand.gap * 0.9, 0.07, 0.25)
  const x = omega * delta
  const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x)
  for (const axis of AXES) {
    const waiting = hand[axis]
    const pull = (speed[axis] + omega * waiting) * delta
    speed[axis] = (speed[axis] - omega * pull) * decay
    hand[axis] = (waiting + pull) * decay
    step[axis] = waiting - hand[axis]
  }
  const grip = interior ? -0.45 : 1 // as with dragging: inside, the cabin follows the hand
  spherical.setFromVector3(offset.copy(camera.position).sub(orbit.target))
  spherical.theta -= step.turn * grip
  spherical.phi = THREE.MathUtils.clamp(spherical.phi - step.tilt * grip, orbit.minPolarAngle, orbit.maxPolarAngle)
  spherical.radius = THREE.MathUtils.clamp(spherical.radius * Math.exp(-step.zoom), orbit.minDistance, orbit.maxDistance)
  camera.position.setFromSpherical(spherical).add(orbit.target)
  camera.lookAt(orbit.target)
  anim.lastInput = performance.now()
}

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

  useFrame((_, delta) => {
    const orbit = controls.current
    if (!orbit) return
    rig.controls = orbit

    if (anim.camLocked) {
      orbit.enabled = false
      orbit.autoRotate = false
      stopHand()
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
    applyHand(camera, orbit, interior, delta)
    orbit.autoRotate = !interior && !reducedMotion.matches && performance.now() - anim.lastInput > IDLE_BEFORE_AUTOROTATE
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
