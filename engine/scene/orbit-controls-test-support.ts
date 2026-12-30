import * as THREE from 'three'
import { createOrbitController } from './orbit-controls'

export interface PanePoint {
  x: number
  y: number
}

const CAMERA_FIELD_OF_VIEW_DEGREES = 50
const CAMERA_ASPECT_RATIO = 1
const CAMERA_NEAR_PLANE = 1
const PLAN_CAMERA_FAR_PLANE = 100000
const PLAN_CAMERA_POSITION = { x: 0, y: 3000, z: 8000 }
const PANE_HEIGHT_PIXELS = 600
const PANE_WIDTH_PIXELS = 800
const PRIMARY_BUTTON = 0
const SECONDARY_BUTTON = 2
const MOUSE_POINTER_ID = 1

const releases: Array<() => void> = []

export function releaseAfterTest(release: () => void): void {
  releases.push(release)
}

/** For `afterEach`, so controllers and panes are released also when an assertion throws. */
export function releaseControllersAndPanes(): void {
  releases.splice(0).forEach((release) => release())
}

export function controllerOn(
  camera: THREE.PerspectiveCamera,
  domElement: HTMLElement,
): ReturnType<typeof createOrbitController> {
  const controller = createOrbitController(camera, domElement)
  releaseAfterTest(() => controller.dispose())
  return controller
}

// jsdom has no layout and no pointer capture, and the pan divides by the pane height.
export function measuredPane(): HTMLElement {
  const pane = document.createElement('div')
  Object.defineProperty(pane, 'clientHeight', { value: PANE_HEIGHT_PIXELS })
  Object.defineProperty(pane, 'clientWidth', { value: PANE_WIDTH_PIXELS })
  pane.setPointerCapture = () => {}
  pane.releasePointerCapture = () => {}
  pane.hasPointerCapture = () => false
  document.body.appendChild(pane)
  releaseAfterTest(() => pane.remove())
  return pane
}

export function cameraAbovePlan(): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(
    CAMERA_FIELD_OF_VIEW_DEGREES,
    CAMERA_ASPECT_RATIO,
    CAMERA_NEAR_PLANE,
    PLAN_CAMERA_FAR_PLANE,
  )
  camera.position.set(PLAN_CAMERA_POSITION.x, PLAN_CAMERA_POSITION.y, PLAN_CAMERA_POSITION.z)
  return camera
}

// jsdom's MouseEvent plus the two pointer fields that the controls read.
function mousePointer(type: string, button: number, at: PanePoint): MouseEvent {
  const event = new MouseEvent(type, { bubbles: true, button, clientX: at.x, clientY: at.y })
  Object.defineProperty(event, 'pointerId', { value: MOUSE_POINTER_ID })
  Object.defineProperty(event, 'pointerType', { value: 'mouse' })
  return event
}

// The press lands on the pane; the move and the release land on the document, where the controls listen.
function drag(pane: HTMLElement, button: number, path: { from: PanePoint; to: PanePoint }): void {
  pane.dispatchEvent(mousePointer('pointerdown', button, path.from))
  document.dispatchEvent(mousePointer('pointermove', button, path.to))
  document.dispatchEvent(mousePointer('pointerup', button, path.to))
}

export function dragPrimaryButton(pane: HTMLElement, from: PanePoint, to: PanePoint): void {
  drag(pane, PRIMARY_BUTTON, { from, to })
}

export function dragSecondaryButton(pane: HTMLElement, from: PanePoint, to: PanePoint): void {
  drag(pane, SECONDARY_BUTTON, { from, to })
}
