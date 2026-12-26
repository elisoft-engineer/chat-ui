import { useLayoutEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { useReducedMotion } from 'framer-motion'
import * as THREE from 'three'
import type { MotionPreference, VisualQuality, ColorTheme } from '../types'
import { useDarkTheme } from '../useDarkTheme'

interface DotGlobeProps {
  quality: VisualQuality
  motion: MotionPreference
  theme: ColorTheme
  onReady?: () => void
}

function sphereCoordinates(count: number): Float32Array {
  const positions = new Float32Array(count * 3)
  const goldenAngle = Math.PI * (3 - Math.sqrt(5))
  for (let index = 0; index < count; index += 1) {
    const vertical = 1 - (index / (count - 1)) * 2
    const ringRadius = Math.sqrt(1 - vertical * vertical)
    const angle = goldenAngle * index
    const offset = index * 3
    positions[offset] = Math.cos(angle) * ringRadius * 1.25
    positions[offset + 1] = vertical * 1.25
    positions[offset + 2] = Math.sin(angle) * ringRadius * 1.25
  }
  return positions
}

function DotShell({
  count,
  color,
  lightTheme,
  animate,
  onReady,
}: {
  count: number
  color: string
  lightTheme: boolean
  animate: boolean
  onReady?: () => void
}) {
  const globe = useRef<THREE.Group>(null)
  const instances = useRef<THREE.InstancedMesh>(null)
  const ready = useRef(false)
  const positions = useMemo(() => sphereCoordinates(count), [count])
  const marker = useMemo(() => new THREE.Object3D(), [])
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), [])
  const geometry = useMemo(() => new THREE.SphereGeometry(0.032, 10, 8), [])
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.018,
        roughness: lightTheme ? 0.28 : 0.48,
        metalness: lightTheme ? 0.1 : 0.02,
      }),
    [color, lightTheme],
  )

  useLayoutEffect(() => {
    const mesh = instances.current
    if (!mesh) return
    for (let index = 0; index < count; index += 1) {
      const offset = index * 3
      marker.position.set(positions[offset], positions[offset + 1], positions[offset + 2])
      marker.quaternion.setFromUnitVectors(up, marker.position.clone().normalize())
      marker.updateMatrix()
      mesh.setMatrixAt(index, marker.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [count, marker, material, positions, up])

  useFrame((_, delta) => {
    if (!ready.current) {
      ready.current = true
      onReady?.()
    }
    if (globe.current && animate) globe.current.rotation.y += delta * 0.16
  })

  return (
    <>
      <ambientLight intensity={lightTheme ? 0.7 : 0.62} />
      <directionalLight position={[-2, 3, 4]} intensity={lightTheme ? 1.9 : 1.3} />
      {lightTheme && <directionalLight position={[3, 1, -2]} intensity={0.65} color="#ffd3a5" />}
      <group ref={globe} rotation={[-0.12, -0.35, 0.04]}>
        <mesh renderOrder={-1}>
          <sphereGeometry args={[1.215, 24, 18]} />
          <meshBasicMaterial colorWrite={false} depthWrite />
        </mesh>
        <instancedMesh ref={instances} args={[geometry, material, count]} />
      </group>
    </>
  )
}

export default function DotGlobe({ quality, motion, theme, onReady }: DotGlobeProps) {
  const systemReducedMotion = useReducedMotion()
  const reduced = motion === 'reduced' || (motion === 'system' && Boolean(systemReducedMotion))
  const animate = !reduced && quality !== 'low'
  const capabilities = navigator as Navigator & { deviceMemory?: number }
  const limitedDevice =
    (capabilities.hardwareConcurrency || 8) <= 4 || (capabilities.deviceMemory || 8) <= 4
  const count =
    quality === 'low'
      ? 80
      : quality === 'balanced'
        ? 170
        : quality === 'high'
          ? 260
          : limitedDevice
            ? 110
            : 190
  const pixelRatio =
    quality === 'low'
      ? 0.6
      : quality === 'balanced'
        ? 0.85
        : quality === 'high'
          ? 1.2
          : limitedDevice
            ? 0.7
            : 0.95
  const dark = useDarkTheme(theme)
  const color = dark ? '#ffc19b' : '#d45230'

  return (
    <Canvas
      className="dot-globe-canvas"
      camera={{ position: [0, 0, 4], fov: 40 }}
      dpr={[0.5, pixelRatio]}
      frameloop={animate ? 'always' : 'demand'}
      gl={{ alpha: true, antialias: true, powerPreference: 'low-power', depth: true }}
      fallback={null}
      aria-hidden="true"
    >
      <DotShell
        count={count}
        color={color}
        lightTheme={!dark}
        animate={animate}
        onReady={onReady}
      />
    </Canvas>
  )
}
