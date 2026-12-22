import { Suspense, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, useGLTF } from '@react-three/drei'
import { useGarage } from '../store/useGarage'
import { CAR_BY_ID } from '../data/cars'
import { FINISHES, PART_KINDS, PARTS, TIERS } from '../data/config'
import { anim, BAY_Z, palette } from '../director/anim'
import { carGone, carReady, DRACO_PATH } from '../director/director'
import { buildCar } from './buildCar'

const LAMP_X = [-0.65, 0.65] // headlight beam positions across the nose
const PAINT_KEYS = ['metalness', 'roughness', 'clearcoat', 'clearcoatRoughness', 'iridescence']

/** The car currently in the garage. */
export function Car({ tier }) {
  const stageId = useGarage((s) => s.stageId)
  const car = CAR_BY_ID[stageId]
  return (
    <Suspense fallback={null}>
      <CarModel key={car.id} car={car} tier={tier} />
    </Suspense>
  )
}

function CarModel({ car, tier }) {
  const { scene } = useGLTF(car.glb, DRACO_PATH)
  const parts = useMemo(() => buildCar(scene, car), [scene, car])
  const settled = useGarage((s) => s.stage === 'ready')
  const get = useThree((state) => state.get)
  const group = useRef(null)
  const lamps = useRef([])
  const dome = useRef(null)
  const footwell = useRef(null)
  const paintTarget = useMemo(() => new THREE.Color(), [])
  const partTarget = useMemo(() => new THREE.Color(), [])
  const lampTargets = useMemo(() => LAMP_X.map(() => new THREE.Object3D()), [])

  useEffect(() => () => parts.owned.forEach((resource) => resource.dispose()), [parts])

  // Compile the new car's shaders and upload its textures while the door is
  // still shut, then let the director open it. Doing this on the first frame
  // it is seen freezes the picture for a moment on integrated graphics.
  useEffect(() => {
    let live = true
    const { gl, camera, scene } = get()
    const textures = new Set()
    parts.root.traverse((node) => {
      if (!node.isMesh) return
      for (const material of [node.material].flat())
        for (const value of Object.values(material)) if (value?.isTexture) textures.add(value)
    })
    // Drawing the car while its shaders are still compiling in the background
    // would make that frame wait for them, so it stays hidden until they are done.
    parts.root.visible = false
    let frame = 0
    const compile = () => {
      // Keeps badges, tyres and grilles crisp when seen at an angle.
      const anisotropy = Math.min(gl.capabilities.getMaxAnisotropy(), TIERS[useGarage.getState().quality].anisotropy)
      for (const texture of textures) {
        if (texture.anisotropy < anisotropy) {
          texture.anisotropy = anisotropy
          texture.needsUpdate = true
        }
        gl.initTexture(texture)
      }
      // The scene is drawn into the post-processing buffers, not straight to the
      // screen, and shaders differ between the two (linear output, no tone
      // mapping). Compile them for a buffer, or they compile again on the first
      // visible frame: a freeze of seconds on integrated graphics.
      const buffer = new THREE.WebGLRenderTarget(1, 1)
      const previous = gl.getRenderTarget()
      gl.setRenderTarget(buffer)
      const compiled = gl.compileAsync ? gl.compileAsync(parts.root, camera, scene) : Promise.resolve()
      gl.setRenderTarget(previous)
      compiled
        .catch(() => {})
        .then(() => {
          buffer.dispose()
          if (!live) return
          parts.root.visible = true
          // Two frames behind the shut door to upload its meshes, then open up.
          frame = requestAnimationFrame(() => {
            frame = requestAnimationFrame(() => live && carReady(car.id))
          })
        })
    }
    // Start after two frames: the garage re-lights for the new collection at the
    // same moment, and its few new shaders should not queue behind the car's.
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => live && compile())
    })
    return () => {
      live = false
      cancelAnimationFrame(frame)
      carGone(car.id)
    }
  }, [parts, car.id, get])

  // Tell the director where the driver sits in this car.
  useEffect(() => {
    anim.seat.copy(parts.seat)
  }, [parts])

  useFrame((_, delta) => {
    const { paint, head, tail, wheels } = parts
    const config = useGarage.getState().configs[car.id]
    const finish = FINISHES[config.finish]
    const blend = 1 - Math.exp(-delta * 6)

    // Paint blends toward the configured colour and finish instead of snapping.
    paint.color.lerp(paintTarget.set(config.paint), blend)
    for (const key of PAINT_KEYS) {
      paint[key] += (finish[key] - paint[key]) * blend
      if (paint[key] < 0.002) paint[key] = 0
    }
    if (paint.normalMap) {
      paint.normalScale.setScalar(paint.normalScale.x + (finish.flake * 0.15 - paint.normalScale.x) * blend)
    }

    // Rims, calipers, leather: factory materials, or repainted copies blending to the option.
    for (const kind of PART_KINDS) {
      const { meshes, materials } = parts.options[kind]
      if (!meshes.length) continue
      const option = PARTS[kind].options[config[kind]]
      for (const { mesh, factory, custom } of meshes) mesh.material = option.color ? custom : factory
      if (!option.color) continue
      partTarget.set(option.color)
      for (const material of materials) {
        material.color.lerp(partTarget, blend)
        material.metalness += (option.metalness - material.metalness) * blend
        material.roughness += (option.roughness - material.roughness) * blend
      }
    }

    // Roll: wheel spin matches the distance travelled.
    group.current.position.z = anim.carZ
    const spin = (Math.cos(parts.yaw) * (anim.carZ - BAY_Z)) / parts.wheelRadius
    for (const wheel of wheels) wheel.rotation.x = spin

    const beam = anim.headlights
    for (const material of head) material.emissiveIntensity = beam * 8 + anim.flare * 6
    for (const material of tail) material.emissiveIntensity = beam * 3
    for (const lamp of lamps.current) if (lamp) lamp.intensity = beam * 80

    dome.current.intensity = anim.cabin * 0.9
    footwell.current.intensity = anim.cabin * 0.45
    footwell.current.color.copy(palette.accent)
  })

  return (
    <group ref={group} position={[0, 0, BAY_Z]}>
      <group rotation-y={parts.yaw}>
        <primitive object={parts.root} />
      </group>

      {lampTargets.map((target, index) => (
        <group key={index}>
          <primitive object={target} position={[LAMP_X[index], 0, 12]} />
          <spotLight
            ref={(light) => {
              lamps.current[index] = light
            }}
            target={target}
            position={[LAMP_X[index], 0.66, 1.9]}
            angle={0.5}
            penumbra={0.7}
            distance={16}
            decay={1.8}
            intensity={0}
            color="#f3f6ff"
          />
        </group>
      ))}

      {/* Cabin lights for the interior view: a soft dome light and an accent glow in the footwell. */}
      <pointLight
        ref={dome}
        position={[0, parts.seat.y + 0.08, parts.seat.z - 0.25]}
        distance={3}
        decay={1.6}
        intensity={0}
        color="#fff1e0"
      />
      <pointLight
        ref={footwell}
        position={[0, parts.seat.y - 0.55, parts.seat.z + 0.55]}
        distance={2.2}
        decay={1.6}
        intensity={0}
      />

      {/* A parked car's shadow does not change: redraw it only while the car moves. */}
      <ContactShadows
        frames={settled ? 3 : Infinity}
        position={[0, 0.03, 0]}
        scale={9}
        far={1.4}
        blur={2.4}
        opacity={0.8}
        resolution={tier.shadow}
        color="#000000"
      />
    </group>
  )
}

useGLTF.preload(CAR_BY_ID[useGarage.getState().stageId].glb, DRACO_PATH)
