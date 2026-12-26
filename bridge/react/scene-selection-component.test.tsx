import { act, cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { type SceneView } from '../../engine'
import { PerspectiveCamera, Raycaster, sceneOnce } from '../../engine/testing'
import { sceneGraph } from '../../core/scene/scene-node-test-support'
import { createSelectionStore } from '../selection/selection-store'
import { createSurfaceSelectionStore } from '../selection/surface-selection-store'
import { SceneSelection } from './scene-selection'
import { SelectionProvider } from './selection-provider'
import { SurfaceSelectionProvider } from './surface-selection-provider'

const CANVAS_SIZE = 200
const CLICK_POINT = CANVAS_SIZE / 2

const collaborators = vi.hoisted(() => ({
  threeState: {} as Record<string, unknown>,
  invalidate: vi.fn(),
}))

// The 3D library's hook is the only collaborator mocked: it hands the component the canvas,
// camera, raycaster, scene, and invalidate a live view would, so a click can be dispatched without a GPU.
vi.mock('@react-three/fiber', () => ({
  useThree: (select: (state: Record<string, unknown>) => unknown) =>
    select(collaborators.threeState),
}))

afterEach(() => {
  cleanup()
  collaborators.invalidate.mockClear()
})

function emptyRoot() {
  return sceneOnce(
    sceneGraph({
      nodes: [],
      walls: [],
      rooms: [],
      underlays: [],
      openings: [],
      dimensions: [],
      stairs: [],
      furniture: [],
    }),
  ).root
}

function mountedCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: CANVAS_SIZE, height: CANVAS_SIZE }) as DOMRect
  collaborators.threeState = {
    camera: new PerspectiveCamera(50, 1, 1, 100000),
    raycaster: new Raycaster(),
    scene: emptyRoot(),
    gl: { domElement: canvas },
    invalidate: collaborators.invalidate,
  }
  return canvas
}

function dispatchPointer(canvas: HTMLCanvasElement, type: 'pointerdown' | 'pointerup') {
  act(() => {
    canvas.dispatchEvent(
      new MouseEvent(type, { clientX: CLICK_POINT, clientY: CLICK_POINT, bubbles: true }),
    )
  })
}

describe('SceneSelection', () => {
  it('selects the element key of the element the given pick finds under a click on the canvas', () => {
    const canvas = mountedCanvas()
    const selection = createSelectionStore()
    const pick = vi.fn<SceneView['pick']>(() => ({
      element: { kind: 'furniture', id: 'f1' },
      surface: null,
    }))

    render(
      <SelectionProvider store={selection}>
        <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
          <SceneSelection root={emptyRoot()} sceneVersion={0} pick={pick} />
        </SurfaceSelectionProvider>
      </SelectionProvider>,
    )
    dispatchPointer(canvas, 'pointerdown')
    dispatchPointer(canvas, 'pointerup')

    expect(pick).toHaveBeenCalledTimes(1)
    expect(selection.getSelectedIds()).toEqual(new Set(['furniture:f1']))
  })

  it('asks for a frame after the selected ids change', () => {
    mountedCanvas()
    const selection = createSelectionStore()

    render(
      <SelectionProvider store={selection}>
        <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
          <SceneSelection root={emptyRoot()} sceneVersion={0} pick={vi.fn<SceneView['pick']>()} />
        </SurfaceSelectionProvider>
      </SelectionProvider>,
    )
    collaborators.invalidate.mockClear()

    act(() => selection.select({ kind: 'furniture', id: 'f1' }))

    expect(collaborators.invalidate).toHaveBeenCalled()
  })
})
