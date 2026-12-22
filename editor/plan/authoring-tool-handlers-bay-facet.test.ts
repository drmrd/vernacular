import { describe, expect, it, vi } from 'vitest'
import { createSelectionStore, type EditorSession } from '../../bridge'
import { deriveSceneGraph, type Point } from '../../core'
import { houseFloor, houseProject, southBay } from '../../core/bay/bay-house-test-support'
import { handleOpeningKey } from './authoring-tool-handlers'

// The sample bay stands on the south wall from 2800 to 5200 and projects 600 mm south of it.
const project = houseProject(houseFloor([southBay()]))
const graph = deriveSceneGraph(project)

function pressEnterWithTool(placementType: string, candidate: Point) {
  const dispatch = vi.fn()
  const setPlacementRefusal = vi.fn()
  handleOpeningKey({
    session: { dispatch, getProject: () => project } as unknown as EditorSession,
    activeFloorId: 'ground',
    candidate,
    setCandidate: vi.fn(),
    setAnnouncement: vi.fn(),
    selection: createSelectionStore(),
    event: new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }),
    graph,
    placementType,
    setPlacementRefusal,
  })
  return { dispatch, setPlacementRefusal }
}

describe.each([
  ['Window', 'double-hung-window'],
  ['Door', 'single-swing-door'],
])('Enter with the %s tool on a plan with a bay', (_tool, placementType) => {
  it('places nothing with the candidate on a facet and says why', () => {
    const run = pressEnterWithTool(placementType, { x: 4000, y: -600 })

    expect(run.dispatch).not.toHaveBeenCalled()
    expect(run.setPlacementRefusal).toHaveBeenCalledExactlyOnceWith(expect.any(String))
  })

  it('still places with the candidate on a plain stretch of wall', () => {
    const run = pressEnterWithTool(placementType, { x: 1000, y: 0 })

    expect(run.dispatch).toHaveBeenCalledOnce()
  })
})
