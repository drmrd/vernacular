import { expect } from 'vitest'

import { emptyOpeningInteraction, type OpeningPose } from '../../core'
import { createOrbitController } from '../../engine'
import {
  emptyWalkInput,
  seedWalkState,
  type WalkCamera,
  type WalkFrameContext,
} from './walk-session'

// Real orbit controls and a real walk on one camera, for tests of what one leaves to the other.

export const FOV_DEGREES = 50
const DEGREES_PER_HALF_TURN = 180
export const PANE = { width: 800, height: 600 }
export const VIEWPORT = {
  aspect: PANE.width / PANE.height,
  fovRadians: (FOV_DEGREES * Math.PI) / DEGREES_PER_HALF_TURN,
}

const DRAG_START = { x: 100, y: 400 }
const PRIMARY_BUTTON = 0
const POINTER_ID = 1
const WALK_RADIUS_MM = 200

const releases: Array<() => void> = []

/** For `afterEach`, so controllers and panes are released also when an assertion throws. */
export function releaseControlsAndPanes(): void {
  releases.splice(0).forEach((release) => release())
}

// jsdom has no layout and no pointer capture, and the orbit divides by the pane height.
function measuredPane(): HTMLElement {
  const pane = document.createElement('div')
  Object.defineProperty(pane, 'clientHeight', { value: PANE.height })
  Object.defineProperty(pane, 'clientWidth', { value: PANE.width })
  pane.setPointerCapture = () => {}
  pane.releasePointerCapture = () => {}
  pane.hasPointerCapture = () => false
  document.body.appendChild(pane)
  releases.push(() => pane.remove())
  return pane
}

function primaryPointer(type: string, at: { x: number; y: number }): MouseEvent {
  const event = new MouseEvent(type, {
    bubbles: true,
    button: PRIMARY_BUTTON,
    clientX: at.x,
    clientY: at.y,
  })
  Object.defineProperty(event, 'pointerId', { value: POINTER_ID })
  Object.defineProperty(event, 'pointerType', { value: 'mouse' })
  return event
}

// The press lands on the pane; the controls hear the move and the release on the document.
export function drag(pane: HTMLElement, by: { x: number; y: number }): void {
  const to = { x: DRAG_START.x + by.x, y: DRAG_START.y + by.y }
  pane.dispatchEvent(primaryPointer('pointerdown', DRAG_START))
  document.dispatchEvent(primaryPointer('pointermove', to))
  document.dispatchEvent(primaryPointer('pointerup', to))
}

// The controls exist before the view is chosen, as in the app. The caller builds the camera,
// because only a test file may import the engine's testing entry.
export function controlsOn<Camera extends Parameters<typeof createOrbitController>[0]>(
  camera: Camera,
) {
  const pane = measuredPane()
  const controller = createOrbitController(camera, pane)
  releases.push(() => controller.dispose())
  return { camera, pane, controller }
}

// The world directions of the right and top edges of the picture.
export function pictureAxes(camera: WalkCamera) {
  camera.updateWorldMatrix(true, false)
  const [rx = 0, ry = 0, rz = 0, , ux = 0, uy = 0, uz = 0] = Array.from(camera.matrixWorld.elements)
  return { right: { x: rx, y: ry, z: rz }, up: { x: ux, y: uy, z: uz } }
}

export function expectLevelHorizon(camera: WalkCamera): void {
  const { right, up } = pictureAxes(camera)
  expect(right.y).toBeCloseTo(0)
  expect(up.y).toBeGreaterThan(0)
}

/** A walk that starts from the camera's present view, with nothing in its way. */
export function walkFrom(camera: WalkCamera): WalkFrameContext {
  return {
    camera,
    state: { current: seedWalkState(camera, 0) },
    input: { current: emptyWalkInput() },
    openings: { current: [] },
    interaction: { current: emptyOpeningInteraction() },
    openness: { current: new Map<string, OpeningPose>() },
    collisionInputs: {
      walls: [],
      openings: [],
      solidSegments: [],
      radius: WALK_RADIUS_MM,
      floorElevationMm: 0,
    },
  }
}
