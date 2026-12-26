import React, { Suspense, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, RoundedBox } from '@react-three/drei'
import { useReducedMotion } from 'framer-motion'
import * as THREE from 'three'

function Wheel({ position }: { position: [number, number, number] }) {
  return (
    <group position={position} rotation={[Math.PI / 2, 0, 0]}>
      <mesh castShadow>
        <cylinderGeometry args={[0.52, 0.52, 0.3, 28]} />
        <meshStandardMaterial color="#0c1214" roughness={0.8} metalness={0.2} />
      </mesh>
      <mesh position={[0.17, 0, 0]}>
        <cylinderGeometry args={[0.25, 0.25, 0.05, 24]} />
        <meshStandardMaterial color="#9fb0aa" metalness={0.65} roughness={0.35} />
      </mesh>
      <mesh position={[-0.17, 0, 0]}>
        <cylinderGeometry args={[0.25, 0.25, 0.05, 24]} />
        <meshStandardMaterial color="#9fb0aa" metalness={0.65} roughness={0.35} />
      </mesh>
    </group>
  )
}

function WasteTruck() {
  return (
    <group position={[0.15, 0.22, 1.12]} rotation={[0, -0.03, 0]}>
      {/* chassis */}
      <RoundedBox args={[4.55, 0.32, 1.45]} radius={0.08} smoothness={4} position={[0, 0.72, 0]} castShadow>
        <meshStandardMaterial color="#162825" roughness={0.6} metalness={0.35} />
      </RoundedBox>
      {/* hopper body */}
      <RoundedBox args={[2.45, 1.72, 1.66]} radius={0.16} smoothness={5} position={[-1.05, 1.62, 0]} castShadow>
        <meshStandardMaterial color="#e8eee9" roughness={0.48} metalness={0.18} />
      </RoundedBox>
      <RoundedBox args={[2.18, 0.28, 1.42]} radius={0.1} smoothness={4} position={[-1.05, 2.48, 0]}>
        <meshStandardMaterial color="#0f766e" roughness={0.5} />
      </RoundedBox>
      <mesh position={[-1.05, 1.42, 0.84]}>
        <boxGeometry args={[2.05, 0.32, 0.04]} />
        <meshStandardMaterial color="#0f766e" roughness={0.55} />
      </mesh>
      <mesh position={[-1.05, 1.42, -0.84]}>
        <boxGeometry args={[2.05, 0.32, 0.04]} />
        <meshStandardMaterial color="#0f766e" roughness={0.55} />
      </mesh>
      {/* hopper top opening */}
      <RoundedBox args={[1.75, 0.06, 1.15]} radius={0.03} smoothness={3} position={[-1.1, 2.64, 0]}>
        <meshStandardMaterial color="#0b2420" roughness={0.85} />
      </RoundedBox>
      {/* cab */}
      <RoundedBox args={[1.3, 1.46, 1.62]} radius={0.18} smoothness={5} position={[1.55, 1.53, 0]} castShadow>
        <meshStandardMaterial color="#f4f0df" roughness={0.45} metalness={0.12} />
      </RoundedBox>
      <RoundedBox args={[1.14, 0.52, 1.48]} radius={0.1} smoothness={4} position={[1.62, 2.18, 0]}>
        <meshStandardMaterial color="#cfd8d2" roughness={0.5} />
      </RoundedBox>
      {/* windshield */}
      <mesh position={[2.215, 1.86, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[1.28, 0.64]} />
        <meshStandardMaterial color="#173b4d" roughness={0.15} metalness={0.65} />
      </mesh>
      {/* side windows */}
      <mesh position={[1.63, 1.9, 0.816]}>
        <planeGeometry args={[0.64, 0.5]} />
        <meshStandardMaterial color="#173b4d" roughness={0.15} metalness={0.65} />
      </mesh>
      <mesh position={[1.63, 1.9, -0.816]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.64, 0.5]} />
        <meshStandardMaterial color="#173b4d" roughness={0.15} metalness={0.65} />
      </mesh>
      {/* bumper + headlights */}
      <RoundedBox args={[0.2, 0.24, 1.66]} radius={0.06} smoothness={4} position={[2.26, 0.72, 0]}>
        <meshStandardMaterial color="#10211e" roughness={0.6} metalness={0.4} />
      </RoundedBox>
      <mesh position={[2.29, 1.02, 0.55]}>
        <boxGeometry args={[0.08, 0.16, 0.26]} />
        <meshStandardMaterial color="#ffd98a" emissive="#ffc85c" emissiveIntensity={1.3} />
      </mesh>
      <mesh position={[2.29, 1.02, -0.55]}>
        <boxGeometry args={[0.08, 0.16, 0.26]} />
        <meshStandardMaterial color="#ffd98a" emissive="#ffc85c" emissiveIntensity={1.3} />
      </mesh>
      {/* roof beacon */}
      <mesh position={[1.45, 2.55, 0]}>
        <boxGeometry args={[0.34, 0.12, 0.2]} />
        <meshStandardMaterial color="#f4c76b" emissive="#f4b53a" emissiveIntensity={0.9} />
      </mesh>
      {/* side vents */}
      {[-1.55, -1.1, -0.65].map((x) => (
        <mesh key={x} position={[x, 2.02, 0.845]}>
          <boxGeometry args={[0.3, 0.08, 0.03]} />
          <meshStandardMaterial color="#5d6f69" />
        </mesh>
      ))}
      <Wheel position={[1.62, 0.5, 0.82]} />
      <Wheel position={[1.62, 0.5, -0.82]} />
      <Wheel position={[-1.45, 0.5, 0.82]} />
      <Wheel position={[-1.45, 0.5, -0.82]} />
    </group>
  )
}

function WheelBin({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <RoundedBox args={[0.68, 0.86, 0.62]} radius={0.08} smoothness={4} position={[0, 0.58, 0]} castShadow>
        <meshStandardMaterial color="#0f766e" roughness={0.55} />
      </RoundedBox>
      <RoundedBox args={[0.76, 0.12, 0.72]} radius={0.06} smoothness={4} position={[0, 1.07, -0.02]} rotation={[-0.12, 0, 0]}>
        <meshStandardMaterial color="#0b2420" roughness={0.5} />
      </RoundedBox>
      <mesh position={[0, 0.82, 0.315]}>
        <boxGeometry args={[0.42, 0.08, 0.02]} />
        <meshStandardMaterial color="#d8e6df" />
      </mesh>
      <mesh position={[-0.25, 0.12, 0.2]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.11, 0.11, 0.1, 16]} />
        <meshStandardMaterial color="#0c1214" />
      </mesh>
      <mesh position={[0.25, 0.12, 0.2]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.11, 0.11, 0.1, 16]} />
        <meshStandardMaterial color="#0c1214" />
      </mesh>
    </group>
  )
}

function Tree({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.14, 0.9, 10]} />
        <meshStandardMaterial color="#6b4f34" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.25, 0]} castShadow>
        <dodecahedronGeometry args={[0.62, 0]} />
        <meshStandardMaterial color="#2f7d5b" roughness={0.85} />
      </mesh>
      <mesh position={[0.28, 1.72, -0.08]} castShadow>
        <dodecahedronGeometry args={[0.42, 0]} />
        <meshStandardMaterial color="#3e936c" roughness={0.85} />
      </mesh>
    </group>
  )
}

function Building({ position, size, color, rows, cols }: { position: [number, number, number]; size: [number, number, number]; color: string; rows: number; cols: number }) {
  const [w, h, d] = size
  const windows = useMemo(() => {
    const list: Array<[number, number]> = []
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) list.push([r, c])
    return list
  }, [rows, cols])
  return (
    <group position={position}>
      <RoundedBox args={size} radius={0.08} smoothness={3} position={[0, h / 2, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={color} roughness={0.82} />
      </RoundedBox>
      <mesh position={[0, h + 0.04, 0]}>
        <boxGeometry args={[w * 0.96, 0.08, d * 0.96]} />
        <meshStandardMaterial color="#173a33" roughness={0.8} />
      </mesh>
      {windows.map(([r, c]) => {
        const lit = (r * 3 + c * 5) % 4 !== 0
        return (
          <mesh key={`${r}-${c}`} position={[-w / 2 + (c + 0.5) * (w / cols), 0.62 + r * ((h - 0.95) / Math.max(rows, 1)), d / 2 + 0.012]}>
            <planeGeometry args={[Math.min(0.26, w / cols - 0.16), Math.min(0.34, (h - 0.8) / rows - 0.2)]} />
            <meshStandardMaterial color={lit ? '#f5d896' : '#28443f'} emissive={lit ? '#f2bf63' : '#000000'} emissiveIntensity={lit ? 0.55 : 0} roughness={0.5} />
          </mesh>
        )
      })}
    </group>
  )
}

function RouteTrail() {
  const points = useMemo(() => [
    new THREE.Vector3(-4.4, 0.13, 2.08), new THREE.Vector3(-2.3, 0.13, 2.08), new THREE.Vector3(2.6, 0.13, 2.08), new THREE.Vector3(4.4, 0.13, 2.08),
  ], [])
  const curve = useMemo(() => new THREE.CatmullRomCurve3(points), [points])
  return (
    <mesh>
      <tubeGeometry args={[curve, 40, 0.035, 6, false]} />
      <meshStandardMaterial color="#64d8b9" emissive="#2bb896" emissiveIntensity={0.7} roughness={0.4} />
    </mesh>
  )
}

function SceneContent({ reduced }: { reduced: boolean }) {
  const group = useRef<THREE.Group>(null)
  useFrame((state) => {
    if (!group.current) return
    const target = reduced ? 0 : Math.sin(state.clock.elapsedTime * 0.35) * 0.02
    group.current.rotation.y += (target - group.current.rotation.y) * 0.04
  })
  return (
    <>
      <ambientLight intensity={0.95} />
      <hemisphereLight args={['#d7fff2', '#10231f', 0.55]} />
      <directionalLight position={[6, 9, 6]} intensity={2.2} color="#fff1d6" castShadow shadow-mapSize={[1024, 1024]} />
      <pointLight position={[-4, 4, 5]} intensity={12} color="#4fd1b5" distance={14} />
      <fog attach="fog" args={['#0b2420', 13, 27]} />
      <group ref={group} position={[0, -0.2, 0]} rotation={[0, -0.12, 0]}>
        {/* ground */}
        <RoundedBox args={[10.6, 0.28, 8.2]} radius={0.16} smoothness={4} position={[0, -0.14, 0]} receiveShadow>
          <meshStandardMaterial color="#12342d" roughness={0.95} />
        </RoundedBox>
        {/* road */}
        <mesh position={[0, 0.015, 1.1]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[10.2, 2.2]} />
          <meshStandardMaterial color="#31423e" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.02, 2.23]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[10.2, 0.1]} />
          <meshStandardMaterial color="#d8ccb0" roughness={0.85} />
        </mesh>
        {[-3.8, -1.9, 0, 1.9, 3.8].map((x) => (
          <mesh key={x} position={[x, 0.022, 2.02]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.85, 0.07]} />
            <meshStandardMaterial color="#f0dfae" roughness={0.8} />
          </mesh>
        ))}
        {/* skyline */}
        <Building position={[-3.75, 0, -2.18]} size={[1.75, 3.25, 1.65]} color="#1b4a40" rows={6} cols={3} />
        <Building position={[-1.78, 0, -2.42]} size={[1.55, 2.2, 1.35]} color="#24564b" rows={4} cols={3} />
        <Building position={[0.15, 0, -2.5]} size={[1.7, 3.9, 1.55]} color="#184238" rows={7} cols={3} />
        <Building position={[2.18, 0, -2.32]} size={[1.55, 2.75, 1.45]} color="#2a5c51" rows={5} cols={3} />
        <Building position={[3.95, 0, -2.15]} size={[1.45, 1.95, 1.55]} color="#1d4a41" rows={3} cols={3} />
        {/* service lane trees + bins */}
        <Tree position={[-4.35, 0, 0.25]} scale={0.85} />
        <Tree position={[4.35, 0, 0.2]} scale={1} />
        <Tree position={[3.55, 0, -0.35]} scale={0.7} />
        <WheelBin position={[-2.45, 0, 0.5]} rotation={0.18} />
        <WheelBin position={[-3.15, 0, 0.36]} rotation={-0.12} />
        <WheelBin position={[2.72, 0, 0.28]} rotation={0.1} />
        <RouteTrail />
        <WasteTruck />
        {/* waypoint beacons */}
        {[[-4.1, 0, 1.92], [4.0, 0, 1.92]].map((p, i) => (
          <mesh key={i} position={p as [number, number, number]}>
            <sphereGeometry args={[0.1, 16, 16]} />
            <meshStandardMaterial color="#f4c76b" emissive="#f4b53a" emissiveIntensity={1.2} />
          </mesh>
        ))}
      </group>
    </>
  )
}

export default function TruckScene({ onResetRef }: { onResetRef?: React.MutableRefObject<(() => void) | null> }) {
  const reduced = Boolean(useReducedMotion())
  const controls = useRef<any>(null)
  if (onResetRef) onResetRef.current = () => controls.current?.reset?.()
  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      camera={{ position: [8.2, 6.3, 9.4], fov: 34, near: 0.1, far: 80 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      aria-label="Interactive 3D demonstration scene: a waste collection truck and wheelie bins in a miniature city"
    >
      <Suspense fallback={null}>
        <SceneContent reduced={reduced} />
      </Suspense>
      <OrbitControls ref={controls} target={[0, 0.95, 0.15]} enablePan={false} enableZoom={false} enableDamping dampingFactor={0.08} autoRotate={!reduced} autoRotateSpeed={0.55} minPolarAngle={0.95} maxPolarAngle={1.38} minAzimuthAngle={-1.05} maxAzimuthAngle={0.75} />
    </Canvas>
  )
}
