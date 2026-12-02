'use client'

import { Edges, Grid, Html, OrbitControls } from '@react-three/drei'
import { Canvas, type ThreeEvent, useFrame } from '@react-three/fiber'
import { Component, useRef, useState } from 'react'
import type { Group } from 'three'
import type { DailyPoint } from '@/lib/types'

// three.js cannot parse oklch, so these mirror the theme tokens in globals.css.
const FOREGROUND = '#f5f5f5'
const MUTED = '#5a5a5a'
const GRID_CELL = '#1f1f1f'
const GRID_SECTION = '#3a3a3a'

const BAR_WIDTH = 0.62
const BAR_GAP = 0.32
const MAX_HEIGHT = 4
const GROW_SECONDS = 0.9

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3

function Bar({
  point,
  index,
  x,
  max,
  lit,
  reduceMotion,
  onHover,
}: {
  point: DailyPoint
  index: number
  x: number
  max: number
  lit: boolean
  reduceMotion: boolean
  onHover: (index: number | null) => void
}) {
  const pingRef = useRef<Group>(null)
  const nokoRef = useRef<Group>(null)
  const elapsed = useRef(reduceMotion ? Number.POSITIVE_INFINITY : -index * 0.04)

  const pingHeight = (Math.max(0, point.ping) / max) * MAX_HEIGHT
  const nokoHeight = (Math.max(0, point.nokosly) / max) * MAX_HEIGHT

  useFrame((_, delta) => {
    elapsed.current += delta
    const t = easeOutCubic(Math.min(1, Math.max(0, elapsed.current / GROW_SECONDS)))
    const ping = Math.max(0.0001, pingHeight * t)
    const noko = Math.max(0.0001, nokoHeight * t)
    if (pingRef.current) pingRef.current.scale.y = ping
    if (nokoRef.current) {
      nokoRef.current.position.y = ping
      nokoRef.current.scale.y = noko
    }
  })

  const color = lit ? FOREGROUND : MUTED

  return (
    <group
      position={[x, 0, 0]}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation()
        onHover(index)
        document.body.style.cursor = 'crosshair'
      }}
      onPointerOut={() => {
        onHover(null)
        document.body.style.cursor = ''
      }}
    >
      {pingHeight > 0 && (
        <group ref={pingRef}>
          <mesh position={[0, 0.5, 0]}>
            <boxGeometry args={[BAR_WIDTH, 1, BAR_WIDTH]} />
            <meshStandardMaterial color={color} roughness={0.55} metalness={0.1} />
          </mesh>
        </group>
      )}
      {nokoHeight > 0 && (
        <group ref={nokoRef}>
          <mesh position={[0, 0.5, 0]}>
            <boxGeometry args={[BAR_WIDTH, 1, BAR_WIDTH]} />
            <meshBasicMaterial color={color} transparent opacity={lit ? 0.14 : 0.05} depthWrite={false} />
            <Edges color={color} />
          </mesh>
        </group>
      )}
    </group>
  )
}

function supportsWebGL() {
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return gl !== null
  } catch {
    return false
  }
}

class WebGLBoundary extends Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? <WebGLUnavailable /> : this.props.children
  }
}

function WebGLUnavailable() {
  return (
    <div className="flex flex-1 items-center justify-center p-4 text-center text-xs text-muted-foreground">
      # webgl tidak tersedia di perangkat ini · chart 2d tetap jalan
    </div>
  )
}

export function DailySkyline(props: React.ComponentProps<typeof SkylineScene>) {
  const [supported] = useState(supportsWebGL)
  if (!supported) return <WebGLUnavailable />
  return (
    <WebGLBoundary>
      <SkylineScene {...props} />
    </WebGLBoundary>
  )
}

function SkylineScene({
  daily,
  today,
  active,
  onActiveChange,
  reduceMotion,
}: {
  daily: DailyPoint[]
  today: string
  active: number | null
  onActiveChange: (index: number | null) => void
  reduceMotion: boolean
}) {
  const max = Math.max(1, ...daily.map((d) => Math.max(0, d.ping) + Math.max(0, d.nokosly)))
  const step = BAR_WIDTH + BAR_GAP
  const offset = ((daily.length - 1) * step) / 2

  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [7.5, 5.5, 9.5], fov: 38 }}
      gl={{ antialias: true }}
      onPointerMissed={() => onActiveChange(null)}
    >
      <color attach="background" args={['#000000']} />
      <fog attach="fog" args={['#000000', 14, 26]} />
      <ambientLight intensity={0.55} />
      <directionalLight position={[6, 10, 6]} intensity={1.6} />
      <directionalLight position={[-6, 4, -4]} intensity={0.35} />

      <group position={[0, -1.6, 0]}>
        {daily.map((d, i) => {
          const lit = active === null ? d.day === today : active === i
          return (
            <Bar
              key={d.day}
              point={d}
              index={i}
              x={i * step - offset}
              max={max}
              lit={lit}
              reduceMotion={reduceMotion}
              onHover={onActiveChange}
            />
          )
        })}

        {daily.map((d, i) =>
          (daily.length - 1 - i) % 2 === 0 ? (
            <Html
              key={d.day}
              position={[i * step - offset, -0.05, BAR_WIDTH]}
              center
              className="pointer-events-none select-none"
            >
              <span
                className={
                  (active === null ? d.day === today : active === i)
                    ? 'text-[11px] font-bold text-foreground tabular-nums'
                    : 'text-[11px] text-muted-foreground tabular-nums'
                }
              >
                {d.day.slice(8)}
              </span>
            </Html>
          ) : null,
        )}

        <Grid
          args={[20, 20]}
          cellSize={0.5}
          cellThickness={0.6}
          cellColor={GRID_CELL}
          sectionSize={step * 2}
          sectionThickness={1}
          sectionColor={GRID_SECTION}
          fadeDistance={22}
          fadeStrength={1.5}
          position={[0, -0.001, 0]}
        />
      </group>

      <OrbitControls
        enablePan={false}
        enableZoom={false}
        autoRotate={!reduceMotion && active === null}
        autoRotateSpeed={0.6}
        minPolarAngle={Math.PI / 6}
        maxPolarAngle={Math.PI / 2.15}
        makeDefault
      />
    </Canvas>
  )
}
