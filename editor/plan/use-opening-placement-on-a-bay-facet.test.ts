import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import { createSelectionStore, type EditorSession } from '../../bridge'
import { deriveSceneGraph, type Point } from '../../core'
import { houseFloor, houseProject, southBay } from '../../core/bay/bay-house-test-support'
import { OpeningToolProvider, useOpeningTool } from './opening-tool-context'
import { useOpeningPlacement } from './use-opening-placement'
import { worldToScreen, type Viewport } from './viewport'

afterEach(cleanup)

const VIEWPORT: Viewport = { scale: 1, offset: { x: 0, y: 0 } }

// The sample bay stands on the south wall from 2800 to 5200 and projects 600 mm south of it.
const project = houseProject(houseFloor([southBay()]))
const graph = deriveSceneGraph(project)

// jsdom reports a zero-sized canvas; pin its rect to its pixel size so a click maps one-to-one.
function clickAt(world: Point) {
  const canvas = document.createElement('canvas')
  canvas.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: canvas.width, height: canvas.height }) as DOMRect
  const { x, y } = worldToScreen(world, VIEWPORT)
  return { clientX: x, clientY: y, currentTarget: canvas } as unknown as Parameters<
    ReturnType<typeof useOpeningPlacement>['onPointerDown']
  >[0]
}

function pressWithTool(placementType: string, at: Point) {
  const dispatch = vi.fn()
  const session = { dispatch, getProject: () => project } as unknown as EditorSession
  const { result } = renderHook(
    () => ({
      placement: useOpeningPlacement({
        session,
        graph,
        tool: 'place-opening',
        viewport: VIEWPORT,
        placementType,
        selection: createSelectionStore(),
      }),
      opening: useOpeningTool(),
    }),
    { wrapper: OpeningToolProvider },
  )
  act(() => {
    result.current.placement.onPointerDown(clickAt(at))
  })
  return { dispatch, refusal: () => result.current.opening.placementRefusal }
}

describe.each([
  ['Window', 'double-hung-window'],
  ['Door', 'single-swing-door'],
])('a press with the %s tool on a plan with a bay', (_tool, placementType) => {
  it.each([
    ['front', { x: 4000, y: -600 }],
    ['side', { x: 3100, y: -300 }],
  ])('places nothing on the %s facet and says why', (_facet, at) => {
    const run = pressWithTool(placementType, at)

    expect(run.dispatch).not.toHaveBeenCalled()
    expect(run.refusal()).not.toBeNull()
  })

  it('still places on a plain stretch of wall', () => {
    const run = pressWithTool(placementType, { x: 1000, y: 0 })

    expect(run.dispatch).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        params: expect.objectContaining({
          floorId: 'ground',
          opening: expect.objectContaining({ type: placementType, hostWallId: 'south' }),
        }),
      }),
    )
  })
})
