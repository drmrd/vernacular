import { planToWorld, type Point } from '../../core'
import { pickSceneAt, type SceneRoot, type SceneView } from '../../engine'

/** A plan point and the height above the floor it stands at. */
export interface Spot {
  readonly plan: Point
  readonly height: number
}

/**
 * The pick a scene view gives, over a root a test built itself: a click picks what lies under it
 * in `root`, as the view picks in the scene it shows.
 */
export function pickIn(root: SceneRoot): SceneView['pick'] {
  return (request) => pickSceneAt({ ...request, root })
}

/** The side of the square canvas {@link stubCanvas} stands for, in pixels. */
export const CANVAS_SIZE = 200

/** The pixel at the middle of the stub canvas, which maps to the origin of device coordinates. */
export const CANVAS_CENTER = CANVAS_SIZE / 2

/** A canvas stub whose bounding rect lets a click at its center map to the device origin. */
export function stubCanvas(): HTMLCanvasElement {
  return {
    getBoundingClientRect: () => ({ left: 0, top: 0, width: CANVAS_SIZE, height: CANVAS_SIZE }),
  } as unknown as HTMLCanvasElement
}

/** A pointer event at (`clientX`, `clientY`), with the shift key held when `shiftKey` is set. */
export function clickAt(clientX: number, clientY: number, shiftKey = false): PointerEvent {
  return { clientX, clientY, shiftKey, metaKey: false, ctrlKey: false } as unknown as PointerEvent
}

/** A plain pointer event at the canvas center with no modifier keys held. */
export function centerClick(): PointerEvent {
  return clickAt(CANVAS_CENTER, CANVAS_CENTER)
}

// The near and far planes, in millimeters, of a camera that takes in a whole test building.
const NEAR_PLANE = 1
const FAR_PLANE = 100000

/**
 * The parts of a perspective camera that aiming one takes. A support module may not import the
 * engine testing entry, so the test makes the camera and hands it over.
 */
interface AimableCamera {
  near: number
  far: number
  position: { set(x: number, y: number, z: number): unknown }
  lookAt(x: number, y: number, z: number): void
  updateProjectionMatrix(): void
  updateMatrixWorld(force?: boolean): void
}

/** Puts `camera` at `from`, aimed at `at`, ready to cast a ray through the canvas center. */
export function cameraLooking<C extends AimableCamera>(camera: C, from: Spot, at: Spot): C {
  const eye = planToWorld(from.plan, from.height)
  const target = planToWorld(at.plan, at.height)
  camera.near = NEAR_PLANE
  camera.far = FAR_PLANE
  camera.updateProjectionMatrix()
  camera.position.set(eye.x, eye.y, eye.z)
  camera.lookAt(target.x, target.y, target.z)
  camera.updateMatrixWorld(true)
  return camera
}
