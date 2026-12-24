import { act } from '@testing-library/react'
import { useEffect } from 'react'
import { vi } from 'vitest'

import type { SceneAim } from '../../core'
import type { SceneView } from '../../engine'
import { STRAIGHT_DOWN_AIM } from '../scene-placement/scene-placement-test-support'

/** The side of the square canvas the stand-in has, in CSS pixels; a power of two, so device coordinates are exact. */
export const PLACEMENT_CANVAS_SIZE = 256

/** The vector a caller passes to read the eye's direction into. */
interface DirectionTarget {
  set(x: number, y: number, z: number): DirectionTarget
}

const IDENTITY_MATRIX = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]

/** The eye of the stand-in: every way a component could read where the camera is and faces. */
const camera = {
  isCamera: true,
  position: { x: 0, y: 0, z: 0 },
  quaternion: { x: 0, y: 0, z: 0, w: 1 },
  matrixWorld: { elements: [...IDENTITY_MATRIX] },
  matrixWorldInverse: { elements: [...IDENTITY_MATRIX] },
  updateMatrixWorld: vi.fn(),
  updateWorldMatrix: vi.fn(),
  getWorldDirection: (target: DirectionTarget): DirectionTarget => {
    const { elements } = camera.matrixWorld
    // The eye looks along its own negative z axis, the third column of its world matrix.
    return target.set(0 - (elements[8] ?? 0), 0 - (elements[9] ?? 0), 0 - (elements[10] ?? -1))
  },
}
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

type FrameCallback = (state: never, delta: number) => void

const frameSubscribers = new Set<{ current: FrameCallback }>()

/** The stand-in for the 3D library: the state hook, and a frame hook that holds its subscriber while mounted. */
export function placementFiberStandIn() {
  return {
    useThree: (select: (state: typeof placementThree) => unknown) => select(placementThree),
    useFrame: (callback: FrameCallback) => {
      useEffect(() => {
        const subscriber = { current: callback }
        frameSubscribers.add(subscriber)
        return () => {
          frameSubscribers.delete(subscriber)
        }
      })
    },
  }
}

/** Runs every mounted frame callback the way one drawn frame does. */
export function drawPlacementFrame(): void {
  act(() => {
    for (const subscriber of frameSubscribers) subscriber.current(undefined as never, 0)
  })
}

/** Puts the eye back where it starts and forgets what earlier tests asked of the scene and the frame loop. */
export function resetPlacementThree(): void {
  placementScene.add.mockReset()
  placementScene.remove.mockReset()
  placementThree.invalidate.mockReset()
  placementThree.size = { width: PLACEMENT_CANVAS_SIZE, height: PLACEMENT_CANVAS_SIZE }
  camera.position = { x: 0, y: 0, z: 0 }
  camera.quaternion = { x: 0, y: 0, z: 0, w: 1 }
  camera.matrixWorld = { elements: [...IDENTITY_MATRIX] }
  camera.matrixWorldInverse = { elements: [...IDENTITY_MATRIX] }
  frameSubscribers.clear()
}

const COLUMN_X = 12
const EYE_STEP_MM = 500
const TURN_STEP = 0.1

/** Walks the eye sideways, as a key held down moves the camera between two frames. */
export function moveEye(): void {
  camera.position = { ...camera.position, x: camera.position.x + EYE_STEP_MM }
  const elements = [...camera.matrixWorld.elements]
  elements[COLUMN_X] = (elements[COLUMN_X] ?? 0) + EYE_STEP_MM
  camera.matrixWorld = { elements }
  camera.matrixWorldInverse = { elements: elements.map((value) => 0 - value) }
}

/** Turns the eye in place, as a look drag does between two frames. */
export function turnEye(): void {
  const { x, y, z, w } = camera.quaternion
  camera.quaternion = { x, y: y + TURN_STEP, z, w: w - TURN_STEP }
  const elements = [...camera.matrixWorld.elements]
  elements[0] = (elements[0] ?? 1) - TURN_STEP
  elements[2] = (elements[2] ?? 0) + TURN_STEP
  camera.matrixWorld = { elements }
  camera.matrixWorldInverse = { elements: elements.map((value) => 0 - value) }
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

/** Gives `element` the pointer lock, as a browser does once it has captured the pointer. */
export function holdPointerLock(element: Element): void {
  Object.defineProperty(document, 'pointerLockElement', { value: element, configurable: true })
  act(() => {
    document.dispatchEvent(new Event('pointerlockchange'))
  })
}

/** Frees the pointer, as a browser does on Escape or when the window loses focus. */
export function releasePointerLock(): void {
  Reflect.deleteProperty(document, 'pointerLockElement')
  act(() => {
    document.dispatchEvent(new Event('pointerlockchange'))
  })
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

/** Every group the placement has added to the persistent scene, the ones it later took away included. */
export function groupsAdded(): GhostGroup[] {
  return placementScene.add.mock.calls.map(([group]) => group as GhostGroup)
}

/** What the scene shows of the ghost: how many objects its groups hold between them. */
export function ghostObjectsDrawn(): number {
  return groupsAdded().reduce((total, group) => total + group.children.length, 0)
}

const watches: { mockRestore(): void }[] = []

/** The pointer listeners the placement has put on the canvas, by event type; undone by {@link restoreWatchedListeners}. */
export function watchPointerListeners(): { added(): string[] } {
  const spy = vi.spyOn(placementCanvas, 'addEventListener')
  watches.push(spy)
  return {
    added: () => spy.mock.calls.map(([type]) => type).filter((type) => type.startsWith('pointer')),
  }
}

/** Puts the canvas back as it was before any {@link watchPointerListeners}; run it after each case, pass or fail. */
export function restoreWatchedListeners(): void {
  for (const spy of watches.splice(0)) spy.mockRestore()
}

/**
 * Turns the eye in place, level, so it looks along `forward` in plan (plan y runs to world -z, as
 * `planToWorld` maps it): the quaternion, the world matrix, and `getWorldDirection` all agree.
 */
export function faceEye(forward: { readonly x: number; readonly y: number }): void {
  const length = Math.hypot(forward.x, forward.y)
  // The eye's own z axis points away from where it looks: world (-forward.x, 0, forward.y).
  const sin = 0 - forward.x / length
  const cos = forward.y / length
  const half = Math.atan2(sin, cos) / 2
  camera.quaternion = { x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) }
  const elements = [...IDENTITY_MATRIX]
  elements[0] = cos
  elements[2] = 0 - sin
  elements[8] = sin
  elements[10] = cos
  camera.matrixWorld = { elements }
  camera.matrixWorldInverse = { elements: [...elements] }
}

/**
 * Turns the eye to look straight down at the plan, with plan north at the top of the view: its own
 * z axis points up the world y axis, so it looks along no plan direction.
 */
export function faceStraightDown(): void {
  // A quarter turn down about the x axis: the half angle of the quaternion is an eighth turn.
  camera.quaternion = { x: 0 - Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }
  const elements = [...IDENTITY_MATRIX]
  elements[5] = 0
  elements[6] = -1
  elements[9] = 1
  elements[10] = 0
  camera.matrixWorld = { elements }
  // A rotation's inverse is its transpose.
  const inverse = [...elements]
  inverse[6] = 1
  inverse[9] = -1
  camera.matrixWorldInverse = { elements: inverse }
}
