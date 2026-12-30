import { act, cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { type SceneView } from '../../engine'
import { PerspectiveCamera, Raycaster, sceneOnce } from '../../engine/testing'
import { assignSurfacePaint, colorFromHex, exteriorRegionRef } from '../../core'
import { houseFloor, houseProject } from '../../core/bay/bay-house-test-support'
import { sceneGraph } from '../../core/scene/scene-node-test-support'
import { createEditorSession } from '../../session/testing'
import { createSelectionStore } from '../selection/selection-store'
import { createSurfaceSelectionStore } from '../selection/surface-selection-store'
import { EditorSessionProvider } from './editor-session-provider'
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

/** The component with its stores and a session over a house with nothing painted. */
function mountSelection(pick: SceneView['pick']) {
  const selection = createSelectionStore()
  const surfaces = createSurfaceSelectionStore()
  const session = createEditorSession(houseProject(houseFloor()))
  render(
    <EditorSessionProvider session={session}>
      <SelectionProvider store={selection}>
        <SurfaceSelectionProvider store={surfaces}>
          <SceneSelection root={emptyRoot()} sceneVersion={0} pick={pick} />
        </SurfaceSelectionProvider>
      </SelectionProvider>
    </EditorSessionProvider>,
  )
  return { session, selection, surfaces }
}

function click(canvas: HTMLCanvasElement) {
  dispatchPointer(canvas, 'pointerdown')
  dispatchPointer(canvas, 'pointerup')
}

describe('SceneSelection', () => {
  it('selects the element key of the element the given pick finds under a click on the canvas', () => {
    const canvas = mountedCanvas()
    const pick = vi.fn<SceneView['pick']>(() => ({
      element: { kind: 'furniture', id: 'f1' },
      surface: null,
      point: null,
    }))
    const { selection } = mountSelection(pick)

    click(canvas)

    expect(pick).toHaveBeenCalledTimes(1)
    expect(selection.getSelectedIds()).toEqual(new Set(['furniture:f1']))
  })

  it('makes the story active on a click on an outdoor face of a bare story', () => {
    const canvas = mountedCanvas()
    const { surfaces } = mountSelection(() => ({
      element: { kind: 'wall', id: 'south' },
      surface: exteriorRegionRef('south', 'right'),
      point: null,
    }))

    click(canvas)

    expect(surfaces.getActiveSurface()).toEqual({ kind: 'story-exterior', floorId: 'ground' })
  })

  it('reads the paint at the click, so a story clad after mount gives the face clicked', () => {
    const canvas = mountedCanvas()
    const { session, surfaces } = mountSelection(() => ({
      element: { kind: 'wall', id: 'south' },
      surface: exteriorRegionRef('south', 'right'),
      point: null,
    }))
    const story = { kind: 'story-exterior', floorId: 'ground' } as const
    act(() => {
      session.dispatch(assignSurfacePaint(story, colorFromHex('#8a9a5b')))
    })

    click(canvas)

    expect(surfaces.getActiveSurface()).toEqual(exteriorRegionRef('south', 'right'))
  })

  it('asks for a frame after the selected ids change', () => {
    mountedCanvas()
    const { selection } = mountSelection(vi.fn<SceneView['pick']>())
    collaborators.invalidate.mockClear()

    act(() => selection.select({ kind: 'furniture', id: 'f1' }))

    expect(collaborators.invalidate).toHaveBeenCalled()
  })
})
