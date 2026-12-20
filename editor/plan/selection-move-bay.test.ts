import { afterEach, describe, expect, it } from 'vitest'
import { cleanup } from '@testing-library/react'
import { translateElements, type Point } from '../../core'
import {
  expectPoint,
  houseFloor,
  houseProject,
  SAMPLE_BAY_CENTER_CORNERS,
  southBay,
} from '../../core/bay/bay-house-test-support'
import { deriveSceneGraph } from '../../core/scene/scene-graph'
import { BUILTIN_ELEMENT_EDITORS } from '../elements/builtin-editors'
import { mountSelectionMove } from './selection-move-test-support'

afterEach(cleanup)

const BAY = { kind: 'bay', id: 'bay-1' }
const ON_THE_FRONT_FACET: Point = { x: 4000, y: -600 }
const ALONG_THE_WALL = 500
const AFTER_SLIDE: Point = { x: ON_THE_FRONT_FACET.x + ALONG_THE_WALL, y: ON_THE_FRONT_FACET.y }

function selectedBay() {
  const graph = deriveSceneGraph(houseProject(houseFloor([southBay()])))
  return mountSelectionMove(
    { graph, selectedIds: new Set(['bay:bay-1']) },
    { editors: BUILTIN_ELEMENT_EDITORS },
  )
}

describe('dragging a selected bay with the select tool', () => {
  it('commits one move of the bay by the pointer displacement', () => {
    const mounted = selectedBay()

    mounted.press(ON_THE_FRONT_FACET)
    mounted.move(AFTER_SLIDE)
    mounted.release(AFTER_SLIDE)

    expect(mounted.dispatch.mock.calls).toEqual([
      [translateElements([BAY], { x: ALONG_THE_WALL, y: 0 })],
    ])
  })

  it('shows the projection of the bay at the pointer, and no facet drawn as a wall of its own', () => {
    const mounted = selectedBay()
    mounted.press(ON_THE_FRONT_FACET)

    mounted.move(AFTER_SLIDE)

    const ghost = mounted.ghost()
    const corners = SAMPLE_BAY_CENTER_CORNERS
    expect(ghost).toHaveLength(corners.length)
    ghost.forEach((segment, index) => {
      const from = corners[index] as Point
      const to = corners[(index + 1) % corners.length] as Point
      expectPoint(segment.start, { x: from.x + ALONG_THE_WALL, y: from.y })
      expectPoint(segment.end, { x: to.x + ALONG_THE_WALL, y: to.y })
    })
  })
})
