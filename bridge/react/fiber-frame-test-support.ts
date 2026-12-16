import { act } from '@testing-library/react'
import { useEffect } from 'react'
import { vi } from 'vitest'

type FrameCallback = (state: never, delta: number) => void

const IDENTITY_MATRIX = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]

/** The frame callbacks of the mounted components, kept so a test can draw a frame through them. */
export const frameSubscribers = new Set<{ current: FrameCallback }>()

/** The fake state `useThree` selects from; its spies record what the components ask of the scene. */
export const threeState = {
  camera: {
    position: { x: 0, y: 0, z: 0, set: vi.fn() },
    matrixWorld: { elements: IDENTITY_MATRIX },
    updateWorldMatrix: vi.fn(),
    lookAt: vi.fn(),
  },
  gl: { domElement: document.createElement('canvas') },
  scene: { add: vi.fn(), remove: vi.fn() },
  invalidate: vi.fn(),
}

/** The stand-in for the 3D library: `useFrame` keeps its subscriber while mounted. */
export function fiberStandIn() {
  return {
    useFrame: (callback: FrameCallback) => {
      useEffect(() => {
        const subscriber = { current: callback }
        frameSubscribers.add(subscriber)
        return () => {
          frameSubscribers.delete(subscriber)
        }
      })
    },
    useThree: (select: (state: typeof threeState) => unknown) => select(threeState),
  }
}

/** Runs every frame subscriber the way a drawn frame of the given length does. */
export function drawFrame(delta = 0): void {
  act(() => {
    for (const subscriber of frameSubscribers) {
      subscriber.current(undefined as never, delta)
    }
  })
}
