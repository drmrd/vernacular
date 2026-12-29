import { act, cleanup, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createSurfaceSelectionStore,
  EditorSessionProvider,
  SurfaceSelectionProvider,
  type SurfaceSelectionStore,
} from '../../bridge'
import {
  assignSurfaceTreatment,
  deriveFloorPlanGeometry,
  outdoorFaces,
  type FloorPlanGeometry,
  type SurfaceRef,
} from '../../core'
import { houseFloor, houseProject } from '../../core/bay/bay-house-test-support'
import { createEditorSession } from '../../session/testing'
import { FINISHES } from './cladding-on-the-plan-test-support'
import { useStoryOutdoorFaces } from './use-story-outdoor-faces'
import { useSurfacePaintLayer } from './use-surface-paint-layer'
import type { StoryWallFaces as StoryOutdoorFaces } from './wall-face-finish'

vi.mock('../../core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../core')>()
  return { ...actual, outdoorFaces: vi.fn(actual.outdoorFaces) }
})

beforeEach(() => {
  vi.mocked(outdoorFaces).mockClear()
})
afterEach(cleanup)

const geometryOfTheHouse = (): FloorPlanGeometry => deriveFloorPlanGeometry(houseFloor())

function renderFaces(planGeometry: FloorPlanGeometry | undefined) {
  return renderHook(
    ({ geometry }: { geometry: FloorPlanGeometry | undefined }) => useStoryOutdoorFaces(geometry),
    { initialProps: { geometry: planGeometry } },
  )
}

describe('useStoryOutdoorFaces', () => {
  it('gives the outdoor faces of the story of the geometry', () => {
    const { result } = renderFaces(geometryOfTheHouse())

    expect(result.current?.floorId).toBe('ground')
    expect(result.current?.faces.map(({ wallId }) => wallId).sort()).toEqual([
      'east',
      'north',
      'south',
      'west',
    ])
  })

  it('keeps the faces while the geometry is the same object', () => {
    const geometry = geometryOfTheHouse()
    const { result, rerender } = renderFaces(geometry)
    const first = result.current

    rerender({ geometry })

    expect(result.current).toBe(first)
    expect(outdoorFaces).toHaveBeenCalledTimes(1)
  })

  it('finds the faces again for a new geometry object', () => {
    const { result, rerender } = renderFaces(geometryOfTheHouse())
    const first = result.current

    rerender({ geometry: geometryOfTheHouse() })

    expect(result.current).not.toBe(first)
    expect(outdoorFaces).toHaveBeenCalledTimes(2)
  })

  it('gives null and looks for no faces with no geometry', () => {
    const { result } = renderFaces(undefined)

    expect(result.current).toBeNull()
    expect(outdoorFaces).not.toHaveBeenCalled()
  })
})

const storyFaces = (): StoryOutdoorFaces => ({
  floorId: 'ground',
  faces: outdoorFaces(geometryOfTheHouse()),
})

function renderLayer() {
  const session = createEditorSession(houseProject(houseFloor()))
  const surfaces: SurfaceSelectionStore = createSurfaceSelectionStore()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <EditorSessionProvider session={session}>
      <SurfaceSelectionProvider store={surfaces}>{children}</SurfaceSelectionProvider>
    </EditorSessionProvider>
  )
  const outdoor = storyFaces()
  const view = renderHook(
    (props: { outdoor: StoryOutdoorFaces }) => useSurfacePaintLayer(props.outdoor),
    { wrapper, initialProps: { outdoor } },
  )
  const paintStory = (): void => {
    act(() => {
      const story: SurfaceRef = { kind: 'story-exterior', floorId: 'ground' }
      session.dispatch(assignSurfaceTreatment(story, FINISHES.stucco))
    })
    view.rerender({ outdoor })
  }
  return { ...view, surfaces, outdoor, paintStory }
}

const SOUTH_FACE: SurfaceRef = { kind: 'wall-face', wallId: 'south', side: 'right' }

describe('useSurfacePaintLayer', () => {
  it('reads the story cladding at a distance along an outdoor face', () => {
    const layer = renderLayer()

    layer.paintStory()

    expect(layer.result.current.treatmentForFace('south', 'right', 1000)).toEqual(FINISHES.stucco)
  })

  it('keeps the same layer while paint, faces, and surfaces stay the same', () => {
    const layer = renderLayer()
    const first = layer.result.current

    layer.rerender({ outdoor: layer.outdoor })

    expect(layer.result.current).toBe(first)
  })

  it.each([
    ['highlighted', 'highlight', 'highlightedSurface'],
    ['active', 'select', 'activeSurface'],
  ] as const)('keeps the lookup when a face becomes the %s one', (_, choose, field) => {
    const layer = renderLayer()
    const first = layer.result.current

    act(() => layer.surfaces[choose](SOUTH_FACE))

    expect(layer.result.current).not.toBe(first)
    expect(layer.result.current[field]).toEqual(SOUTH_FACE)
    expect(layer.result.current.treatmentForFace).toBe(first.treatmentForFace)
  })

  it('makes a new lookup for a new paint map', () => {
    const layer = renderLayer()
    const first = layer.result.current.treatmentForFace

    layer.paintStory()

    expect(layer.result.current.treatmentForFace).not.toBe(first)
  })

  it('makes a new lookup for the faces of another geometry', () => {
    const layer = renderLayer()
    const first = layer.result.current.treatmentForFace

    layer.rerender({ outdoor: storyFaces() })

    expect(layer.result.current.treatmentForFace).not.toBe(first)
  })
})
