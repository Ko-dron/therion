import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { MeshReflectorMaterial } from '@react-three/drei'
import { anim, palette, DOOR_Z } from '../director/anim'

const ROOM = { halfWidth: 16, front: 20, height: 5.2 }
const DOOR = { width: 5.4, height: 3.4 }
const BAY = { halfWidth: 3.3, height: 3.8, depth: 11.5 }
const TURNTABLE_RADIUS = 3.1
const STRIP_LENGTH = 6.3 // door → turntable edge

const clamp01 = (value) => Math.min(1, Math.max(0, value))

/** The underground garage: mirror floor, hex light ceiling, door, bay, haze. */
export function Garage({ tier }) {
  return (
    <group>
      <Floor tier={tier} />
      <Shell />
      <HexCeiling />
      <Door />
      <Accents />
      <Turntable />
      <Haze />
    </group>
  )
}

function Floor({ tier }) {
  return (
    <mesh rotation-x={-Math.PI / 2}>
      <planeGeometry args={[90, 90]} />
      {tier.floor > 0 ? (
        <MeshReflectorMaterial
          key={tier.floor}
          resolution={tier.floor}
          blur={[320, 90]}
          mixBlur={0.85}
          mixStrength={22}
          mirror={0.85}
          depthScale={1}
          minDepthThreshold={0.5}
          maxDepthThreshold={1.3}
          color="#0b0b0c"
          metalness={0.7}
          roughness={0.9}
        />
      ) : (
        <meshStandardMaterial color="#050506" metalness={0.85} roughness={0.3} />
      )}
    </mesh>
  )
}

/** Walls, ceiling and the bay behind the door. */
function Shell() {
  const wall = useMemo(() => new THREE.MeshStandardMaterial({ color: '#131417', roughness: 0.85, metalness: 0.1 }), [])
  const dark = useMemo(() => new THREE.MeshStandardMaterial({ color: '#08080a', roughness: 0.95 }), [])
  const sideWidth = ROOM.halfWidth - DOOR.width / 2
  const sideX = DOOR.width / 2 + sideWidth / 2
  const lintel = ROOM.height - DOOR.height
  const depth = ROOM.front - DOOR_Z
  const midZ = (ROOM.front + DOOR_Z) / 2
  const bayZ = DOOR_Z - 0.5 - BAY.depth / 2

  return (
    <group>
      {/* Back wall with the door opening */}
      <mesh material={wall} position={[-sideX, ROOM.height / 2, DOOR_Z - 0.25]}>
        <boxGeometry args={[sideWidth, ROOM.height, 0.5]} />
      </mesh>
      <mesh material={wall} position={[sideX, ROOM.height / 2, DOOR_Z - 0.25]}>
        <boxGeometry args={[sideWidth, ROOM.height, 0.5]} />
      </mesh>
      <mesh material={wall} position={[0, DOOR.height + lintel / 2, DOOR_Z - 0.25]}>
        <boxGeometry args={[DOOR.width, lintel, 0.5]} />
      </mesh>

      {/* Side walls, front wall, ceiling */}
      <mesh material={wall} position={[-ROOM.halfWidth, ROOM.height / 2, midZ]}>
        <boxGeometry args={[0.3, ROOM.height, depth]} />
      </mesh>
      <mesh material={wall} position={[ROOM.halfWidth, ROOM.height / 2, midZ]}>
        <boxGeometry args={[0.3, ROOM.height, depth]} />
      </mesh>
      <mesh material={wall} position={[0, ROOM.height / 2, ROOM.front]}>
        <boxGeometry args={[ROOM.halfWidth * 2, ROOM.height, 0.3]} />
      </mesh>
      <mesh material={dark} position={[0, ROOM.height, midZ]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[ROOM.halfWidth * 2, depth]} />
      </mesh>

      {/* Bay */}
      <mesh material={dark} position={[-BAY.halfWidth, BAY.height / 2, bayZ]}>
        <boxGeometry args={[0.3, BAY.height, BAY.depth]} />
      </mesh>
      <mesh material={dark} position={[BAY.halfWidth, BAY.height / 2, bayZ]}>
        <boxGeometry args={[0.3, BAY.height, BAY.depth]} />
      </mesh>
      <mesh material={dark} position={[0, BAY.height, bayZ]}>
        <boxGeometry args={[BAY.halfWidth * 2, 0.2, BAY.depth]} />
      </mesh>
      <mesh material={dark} position={[0, BAY.height / 2, bayZ - BAY.depth / 2]}>
        <boxGeometry args={[BAY.halfWidth * 2, BAY.height, 0.3]} />
      </mesh>
      <BayLight z={bayZ - BAY.depth / 2 + 0.2} />
    </group>
  )
}

/** Back-light in the bay: silhouettes the car as the door lifts, and flashes on ignition. */
function BayLight({ z }) {
  const panel = useRef(null)
  const lamp = useRef(null)

  useFrame(() => {
    const level = anim.door * (1.1 + anim.flare * 4)
    panel.current.color.copy(palette.light).multiplyScalar(level)
    lamp.current.color.copy(palette.light)
    lamp.current.intensity = anim.door * (14 + anim.flare * 60)
  })

  return (
    <>
      <mesh position={[0, 2.1, z]}>
        <planeGeometry args={[4.6, 0.9]} />
        <meshBasicMaterial ref={panel} color="black" toneMapped={false} fog={false} />
      </mesh>
      <pointLight ref={lamp} position={[0, 3, z + 5]} distance={14} decay={1.6} intensity={0} />
    </>
  )
}

/** Hexagon light panels that switch on ring by ring, from the centre out. */
function HexCeiling() {
  const RINGS = 5
  const SIZE = 1.3
  const mesh = useRef(null)
  const color = useMemo(() => new THREE.Color(), [])
  const drawn = useRef({ lights: -1, r: 0, g: 0, b: 0 }) // what the panels show now

  const cells = useMemo(() => {
    const out = []
    for (let q = -RINGS; q <= RINGS; q++) {
      for (let r = Math.max(-RINGS, -q - RINGS); r <= Math.min(RINGS, -q + RINGS); r++) {
        out.push({
          x: SIZE * Math.sqrt(3) * (q + r / 2),
          z: SIZE * 1.5 * r + 1.5,
          ring: (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2,
        })
      }
    }
    return out
  }, [])

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D()
    dummy.rotation.x = Math.PI / 2
    cells.forEach((cell, index) => {
      dummy.position.set(cell.x, ROOM.height - 0.15, cell.z)
      dummy.updateMatrix()
      mesh.current.setMatrixAt(index, dummy.matrix)
      mesh.current.setColorAt(index, color.setScalar(0))
    })
    mesh.current.instanceMatrix.needsUpdate = true
  }, [cells, color])

  useFrame(({ clock }) => {
    // Once the panels are steady there is nothing to recolour.
    const { lights } = anim
    const { r, g, b } = palette.light
    const was = drawn.current
    const shift = Math.abs(was.r - r) + Math.abs(was.g - g) + Math.abs(was.b - b)
    if (was.lights === lights && (lights === 0 || lights === 1) && shift < 0.002) return
    Object.assign(was, { lights, r, g, b })

    const time = clock.elapsedTime
    cells.forEach((cell, index) => {
      const on = clamp01(anim.lights * (RINGS + 1.6) - cell.ring)
      // Tubes flicker while they strike, then hold steady.
      const flicker = on > 0 && on < 1 ? (Math.sin(time * 90 + cell.ring * 7) > 0 ? 1 : 0.25) : 1
      mesh.current.setColorAt(index, color.copy(palette.light).multiplyScalar(on * flicker * 1.7))
    })
    mesh.current.instanceColor.needsUpdate = true
  })

  return (
    <instancedMesh ref={mesh} args={[null, null, cells.length]} frustumCulled={false}>
      <ringGeometry args={[SIZE - 0.09, SIZE, 6, 1, Math.PI / 6]} />
      <meshBasicMaterial side={THREE.DoubleSide} toneMapped={false} fog={false} />
    </instancedMesh>
  )
}

/** Sectional door that lifts into the lintel. */
function Door() {
  const door = useRef(null)
  const SLATS = 8
  const slat = DOOR.height / SLATS

  useFrame(() => {
    door.current.position.y = anim.door * (DOOR.height + 0.05)
  })

  return (
    <group ref={door} position={[0, 0, DOOR_Z - 0.2]}>
      {Array.from({ length: SLATS }, (_, index) => (
        <mesh key={index} position={[0, slat * (index + 0.5), 0]}>
          <boxGeometry args={[DOOR.width, slat - 0.03, 0.08]} />
          <meshStandardMaterial color="#1b1c20" metalness={0.85} roughness={0.42} />
        </mesh>
      ))}
    </group>
  )
}

/** Accent light: floor strips to the turntable, door frame, wall lines. */
function Accents() {
  const strips = useRef(null)
  const accent = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }), [])
  const wallLine = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false }), [])
  const depth = ROOM.front - DOOR_Z
  const midZ = (ROOM.front + DOOR_Z) / 2
  const frameX = DOOR.width / 2 + 0.06

  useFrame(() => {
    strips.current.scale.z = Math.max(anim.strips, 0.0001)
    accent.color.copy(palette.accent).multiplyScalar(anim.strips * 1.5)
    wallLine.color.copy(palette.accent).multiplyScalar(anim.lights * 0.9)
  })

  return (
    <group>
      {/* Floor strips grow from the door toward the turntable */}
      <group ref={strips} position={[0, 0, DOOR_Z]}>
        {[-1.9, 1.9].map((x) => (
          <mesh key={x} material={accent} position={[x, 0.012, STRIP_LENGTH / 2]}>
            <boxGeometry args={[0.05, 0.02, STRIP_LENGTH]} />
          </mesh>
        ))}
      </group>

      {/* Door frame */}
      {[-frameX, frameX].map((x) => (
        <mesh key={x} material={accent} position={[x, DOOR.height / 2, DOOR_Z + 0.03]}>
          <boxGeometry args={[0.05, DOOR.height, 0.05]} />
        </mesh>
      ))}
      <mesh material={accent} position={[0, DOOR.height + 0.05, DOOR_Z + 0.03]}>
        <boxGeometry args={[frameX * 2 + 0.05, 0.05, 0.05]} />
      </mesh>

      {/* Wall lines */}
      {[-1, 1].map((side) => (
        <mesh key={side} material={wallLine} position={[side * (ROOM.halfWidth - 0.2), 1.4, midZ]}>
          <boxGeometry args={[0.04, 0.06, depth]} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          material={wallLine}
          position={[side * (frameX + (ROOM.halfWidth - frameX) / 2), 1.4, DOOR_Z + 0.03]}
        >
          <boxGeometry args={[ROOM.halfWidth - frameX - 0.6, 0.06, 0.04]} />
        </mesh>
      ))}
    </group>
  )
}

function Turntable() {
  const ring = useRef(null)

  useFrame(() => {
    ring.current.color.copy(palette.accent).multiplyScalar(anim.strips * 1.4)
  })

  return (
    <group>
      <mesh position={[0, 0.012, 0]}>
        <cylinderGeometry args={[TURNTABLE_RADIUS, TURNTABLE_RADIUS, 0.024, 96]} />
        <meshStandardMaterial color="#09090a" metalness={0.6} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.027, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[TURNTABLE_RADIUS + 0.02, TURNTABLE_RADIUS + 0.07, 128]} />
        <meshBasicMaterial ref={ring} color="black" toneMapped={false} fog={false} />
      </mesh>
    </group>
  )
}

/** Low haze drifting across the floor between the door and the turntable. */
function Haze() {
  const COUNT = 9
  const group = useRef(null)

  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const context = canvas.getContext('2d')
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64)
    gradient.addColorStop(0, 'rgba(255,255,255,1)')
    gradient.addColorStop(0.4, 'rgba(255,255,255,0.35)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, 128, 128)
    return new THREE.CanvasTexture(canvas)
  }, [])

  const puffs = useMemo(
    () =>
      Array.from({ length: COUNT }, (_, index) => ({
        x: ((index * 37) % 17) - 8,
        z: -8 + ((index * 53) % 13),
        y: 0.35 + ((index * 29) % 7) * 0.09,
        width: 7 + ((index * 41) % 5),
        speed: 0.12 + ((index * 31) % 5) * 0.03,
        phase: index * 1.7,
      })),
    [],
  )

  useFrame(({ clock }) => {
    const time = clock.elapsedTime
    group.current.children.forEach((sprite, index) => {
      const puff = puffs[index]
      sprite.position.x = puff.x + Math.sin(time * puff.speed + puff.phase) * 3
      sprite.material.opacity = anim.lights * 0.02 * (0.7 + 0.3 * Math.sin(time * 0.3 + puff.phase))
      sprite.material.color.copy(palette.light)
    })
  })

  return (
    <group ref={group}>
      {puffs.map((puff, index) => (
        <sprite key={index} position={[puff.x, puff.y, puff.z]} scale={[puff.width, 1.6, 1]}>
          <spriteMaterial map={texture} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
      ))}
    </group>
  )
}
