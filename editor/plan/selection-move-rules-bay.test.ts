import { describe, expect, it } from 'vitest'
import type { Point } from '../../core'
import { houseFloor, houseProject, southBay } from '../../core/bay/bay-house-test-support'
import { deriveSceneGraph } from '../../core/scene/scene-graph'
import { moveSnapPoint, type MoveSnapScene } from './selection-move-rules'
import { DEFAULT_SNAP_PREFERENCES } from './snap-preferences'

// With the bay at 4037 its front corner on the centerline is at (3437, -600), off the grid.
const FRONT_CORNER: Point = { x: 3437, y: -600 }
const NEAR_THE_FRONT_CORNER: Point = { x: 3444, y: -595 }
const ON_THE_GRID: Point = { x: 3400, y: -600 }

function sceneOf(selectedIds: string[]): MoveSnapScene {
  const graph = deriveSceneGraph(houseProject(houseFloor([southBay({ position: 4037 })])))
  return {
    walls: graph.walls,
    selectedIds: new Set(selectedIds),
    viewport: { scale: 1 },
    preferences: DEFAULT_SNAP_PREFERENCES,
  }
}

describe('the snap of a point moved with a selected bay', () => {
  it('snaps to the corner of the facets of a bay that is not selected', () => {
    expect(moveSnapPoint(sceneOf([]), NEAR_THE_FRONT_CORNER)).toEqual(FRONT_CORNER)
  })

  it('does not snap to the corners of the facets of the bay that is selected', () => {
    expect(moveSnapPoint(sceneOf(['bay:bay-1']), NEAR_THE_FRONT_CORNER)).toEqual(ON_THE_GRID)
  })

  it('does not snap to the corners of the facets of a bay on the wall that is selected', () => {
    expect(moveSnapPoint(sceneOf(['wall:south']), NEAR_THE_FRONT_CORNER)).toEqual(ON_THE_GRID)
  })
})
