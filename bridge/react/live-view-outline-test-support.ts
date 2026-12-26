import { vi } from 'vitest'

import type { Deferred } from './scene-renderer-canvas-test-support'

// What a test needs to run the live view's canvas in jsdom and to read the selection outline
// off the scene it draws. The scene is read structurally, so the bridge stays off three.

const CANVAS_SIZE = 64

interface DrawnObject {
  type: string
  geometry?: { attributes: { position: { count: number } } }
  matrixWorld: { elements: number[] }
  updateWorldMatrix(updateParents: boolean, updateChildren: boolean): void
}

/** The persistent scene that the canvas draws. */
export interface DrawnScene {
  updateMatrixWorld(): void
  traverseVisible(callback: (object: DrawnObject) => void): void
}

/** The slice of a renderer that the library configures and the live view's frame loop touches. */
export function standInRenderer(started: Deferred<void>) {
  return {
    domElement: document.createElement('canvas'),
    toneMapping: 0,
    outputColorSpace: 'srgb-linear',
    render: () => {},
    setSize: () => {},
    setPixelRatio: () => {},
    getPixelRatio: () => 1,
    shadowMap: { enabled: false, type: 0 },
    init: () => started.promise,
  }
}

// jsdom has no layout. The library's Canvas configures only once its container measures larger
// than zero, so the observer fires on observe and the container reports a fixed size.
export function installCanvasLayout(): void {
  class FakeResizeObserver {
    constructor(private readonly callback: () => void) {}
    observe() {
      this.callback()
    }
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: CANVAS_SIZE,
    bottom: CANVAS_SIZE,
    width: CANVAS_SIZE,
    height: CANVAS_SIZE,
    toJSON: () => ({}),
  })
}

/** One entry of an outline: how many points its line has, and how high its source stands. */
export interface OutlineLine {
  points: number
  elevation: number
}

const WORLD_Y = 13

/** The line segments drawn in `scene`, in an order that does not depend on how they were added. */
export function outlineLines(scene: DrawnScene): OutlineLine[] {
  const lines: OutlineLine[] = []
  scene.updateMatrixWorld()
  scene.traverseVisible((object) => {
    if (object.type !== 'LineSegments') return
    object.updateWorldMatrix(true, false)
    lines.push({
      points: object.geometry!.attributes.position.count,
      elevation: object.matrixWorld.elements[WORLD_Y]!,
    })
  })
  return lines.sort((a, b) => a.elevation - b.elevation || a.points - b.points)
}
