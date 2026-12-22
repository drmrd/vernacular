import { act } from '@testing-library/react'
import { vi } from 'vitest'

import type { SceneAim } from '../../core'
import type { SceneView } from '../../engine'
import { STRAIGHT_DOWN_AIM } from '../scene-placement/scene-placement-test-support'

/** The side of the square canvas the stand-in has, in CSS pixels; a power of two, so device coordinates are exact. */
export const PLACEMENT_CANVAS_SIZE = 256

const camera = { isCamera: true }
const raycaster = { isRaycaster: true }

/** The canvas the placement listens on; its rect starts at the page origin. */
export const placementCanvas = document.createElement('canvas')
placementCanvas.getBoundingClientRect = () =>
  ({
    left: 0,
    top: 0,
    width: PLACEMENT_CANVAS_SIZE,
    height: PLACEMENT_CANVAS_SIZE,
  }) as DOMRect

/** The persistent scene: the stand-in records the groups added to it and taken from it. */
export const placementScene = { add: vi.fn(), remove: vi.fn() }

/** The fake state `useThree` selects from, a live canvas without a GPU. */
export const placementThree = {
  camera,
  raycaster,
  scene: placementScene,
  gl: { domElement: placementCanvas },
  size: { width: PLACEMENT_CANVAS_SIZE, height: PLACEMENT_CANVAS_SIZE },
  invalidate: vi.fn(),
}

/** The stand-in for the 3D library, with the one hook the placement reads state through. */
export function placementFiberStandIn() {
  return {
    useThree: (select: (state: typeof placementThree) => unknown) => select(placementThree),
  }
}

/** Forgets what earlier tests asked of the scene and of the frame loop. */
export function resetPlacementThree(): void {
  placementScene.add.mockReset()
  placementScene.remove.mockReset()
  placementThree.invalidate.mockReset()
}

/**
 * An aim that tells where it was asked: the ray's origin carries the pointer's device
 * coordinates, so a test sees which pointer position a call used.
 */
export function aimByPointer(): ReturnType<typeof vi.fn<SceneView['aim']>> {
  return vi.fn<SceneView['aim']>(({ ndc }) => ({
    ...STRAIGHT_DOWN_AIM,
    origin: { x: ndc.x, y: ndc.y, z: 0 },
  }))
}

/** The aim that {@link aimByPointer} gives at the pixel (`x`, `y`) of the stand-in canvas. */
export function aimAtPixel(x: number, y: number): SceneAim {
  const half = PLACEMENT_CANVAS_SIZE / 2
  return {
    ...STRAIGHT_DOWN_AIM,
    origin: { x: (x - half) / half, y: 0 - (y - half) / half, z: 0 },
  }
}

interface PointerAt {
  readonly x: number
  readonly y: number
  readonly button: number
}

function dispatchAt(type: string, { x, y, button }: PointerAt): void {
  act(() => {
    placementCanvas.dispatchEvent(
      new MouseEvent(type, { clientX: x, clientY: y, button, bubbles: true }),
    )
  })
}

/** One pointer event of the primary button on the canvas at the pixel (`x`, `y`). */
export function pointer(type: string, x: number, y: number): void {
  dispatchAt(type, { x, y, button: 0 })
}

/** A press and a release at the same pixel, by the given button. */
export function clickPixel(x: number, y: number, button = 0): void {
  dispatchAt('pointerdown', { x, y, button })
  dispatchAt('pointerup', { x, y, button })
}

interface GhostGroup {
  readonly children: readonly unknown[]
}

/** The groups the placement has put on the persistent scene. */
export function groupsOnScene(): GhostGroup[] {
  return placementScene.add.mock.calls.map(([group]) => group as GhostGroup)
}

/** What the scene shows of the ghost: how many objects its groups hold between them. */
export function ghostObjectsDrawn(): number {
  return groupsOnScene().reduce((total, group) => total + group.children.length, 0)
}

/** The pointer listeners the placement has put on the canvas, by event type. */
export function watchPointerListeners(): { added(): string[]; restore(): void } {
  const spy = vi.spyOn(placementCanvas, 'addEventListener')
  return {
    added: () => spy.mock.calls.map(([type]) => type).filter((type) => type.startsWith('pointer')),
    restore: () => spy.mockRestore(),
  }
}
