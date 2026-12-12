import { pickSceneAt, type SceneRoot, type SceneView } from '../../engine'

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
