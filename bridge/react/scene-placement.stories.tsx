import { Canvas } from '@react-three/fiber'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useCallback, useEffect, useState } from 'react'
import { within, expect, userEvent, waitFor } from 'storybook/test'

import type { GhostPrism, PlacementGhost, SceneAim } from '../../core'
import {
  createScenePlacementStore,
  type ScenePlacementStore,
} from '../scene-placement/scene-placement-store'
import type { NavMode } from './scene-nav-toolbar'
import { ScenePlacement } from './scene-placement'
import { ScenePlacementProvider } from './scene-placement-context'

const TREAD_WIDTH_MM = 1200
const TREAD_DEPTH_MM = 280
const RISER_MM = 170
const TREADS = 3

// An invented flight of three treads stepping down and out from a deck edge on the plan's x axis.
function tread(index: number): GhostPrism {
  const inner = -index * TREAD_DEPTH_MM
  const outer = inner - TREAD_DEPTH_MM
  return {
    footprint: [
      { x: 0, y: outer },
      { x: TREAD_WIDTH_MM, y: outer },
      { x: TREAD_WIDTH_MM, y: inner },
      { x: 0, y: inner },
    ],
    bottom: 0,
    top: (TREADS - index) * RISER_MM,
  }
}

const STEPS_GHOST: PlacementGhost = {
  prisms: Array.from({ length: TREADS }, (_, index) => tread(index)),
  color: 'rgb(200, 150, 60)',
  snapped: true,
}

const AIM_AT_THE_STEPS: SceneAim = {
  origin: { x: 2600, y: 1600, z: 2600 },
  direction: { x: -0.7, y: -0.3, z: -0.648 },
  hit: { point: { x: 600, y: 0, z: 420 }, distance: 3000 },
  pixelSpread: 0.002,
}

const STAGE_STYLE = { width: 480, height: 320 } as const
const CAMERA = { position: [2600, 1600, 2600], fov: 50, near: 10, far: 50000 } as const

// Mounted after the placement inside the canvas, so its effect runs once the placement listens.
function MountedSignal({ onMounted }: { onMounted: () => void }) {
  useEffect(onMounted, [onMounted])
  return null
}

// A store that already holds the placement, so the stage needs no effect to fill it.
function storeHolding(ghost: PlacementGhost, onPlace: () => void): ScenePlacementStore {
  const store = createScenePlacementStore()
  const ignore = () => {}
  store.set({ ghost, onAim: ignore, onLeave: ignore, onPlace })
  return store
}

function PlacementStage({ mode, ghost }: { mode: NavMode; ghost: PlacementGhost }) {
  const [places, setPlaces] = useState(0)
  const [mounted, setMounted] = useState(false)
  const noteMounted = useCallback(() => setMounted(true), [])
  // Filled before the first render, so the placement listens from its first commit and the click
  // waits on no later one. The ghost of a story never changes, so the first one is kept.
  const [store] = useState(() => storeHolding(ghost, () => setPlaces((n) => n + 1)))
  return (
    <ScenePlacementProvider store={store}>
      <p role="status">{`Steps placed: ${places}`}</p>
      <div style={STAGE_STYLE} data-mounted={mounted}>
        <Canvas
          frameloop="demand"
          camera={CAMERA}
          onCreated={({ camera }) => camera.lookAt(600, 200, 420)}
        >
          <ScenePlacement aim={() => AIM_AT_THE_STEPS} mode={mode} />
          <MountedSignal onMounted={noteMounted} />
        </Canvas>
      </div>
    </ScenePlacementProvider>
  )
}

const meta: Meta<typeof ScenePlacement> = {
  title: 'Bridge/ScenePlacement',
  component: ScenePlacement,
  tags: ['autodocs'],
}

export default meta

type Story = StoryObj<typeof ScenePlacement>

async function mountedCanvas(canvasElement: HTMLElement): Promise<Element> {
  return waitFor(() => {
    const drawn = canvasElement.querySelector('[data-mounted="true"] canvas')
    if (drawn === null) throw new Error('The placement is not mounted yet')
    return drawn
  })
}

// A headless browser does not always grant the pointer lock, so the story reports it as held.
async function whilePointerIsCaptured(element: Element, act: () => Promise<void>): Promise<void> {
  const announce = () => document.dispatchEvent(new Event('pointerlockchange'))
  Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => element })
  announce()
  try {
    await act()
  } finally {
    Reflect.deleteProperty(document, 'pointerLockElement')
    announce()
  }
}

export const SnappedGhostPlacesInWalk: Story = {
  render: () => <PlacementStage mode="walk" ghost={STEPS_GHOST} />,
  play: async ({ canvasElement }) => {
    const canvas = await mountedCanvas(canvasElement)
    await whilePointerIsCaptured(canvas, () => userEvent.click(canvas))
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent('Steps placed: 1')
  },
}

export const OrbitTakesNoClickWhileHeld: Story = {
  render: () => <PlacementStage mode="orbit" ghost={STEPS_GHOST} />,
  play: async ({ canvasElement }) => {
    await userEvent.click(await mountedCanvas(canvasElement))
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent('Steps placed: 0')
  },
}
