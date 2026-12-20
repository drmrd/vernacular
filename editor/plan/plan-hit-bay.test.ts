import { describe, expect, it } from 'vitest'
import {
  BUILTIN_ELEMENT_KINDS,
  planBoundsOf,
  type ElementRef,
  type PlanBounds,
  type Point,
} from '../../core'
import { houseFloor, houseProject, southBay } from '../../core/bay/bay-house-test-support'
import { deriveSceneGraph } from '../../core/scene/scene-graph'
import { elementsCrossingRect } from './marquee'
import { planHitTest, type PlanSelectables } from './plan-hit-test'

const TOLERANCE_MM = 50
const BAY: ElementRef = { kind: 'bay', id: 'bay-1' }

interface Plan {
  readonly selectables: PlanSelectables
  /** The room of the house, which takes in the floor inside a bay. */
  readonly room: ElementRef | undefined
}

function planOf(bays = [southBay()]): Plan {
  const graph = deriveSceneGraph(houseProject(houseFloor(bays)))
  return {
    selectables: { graph, kinds: BUILTIN_ELEMENT_KINDS, hiddenNodeIds: new Set() },
    room: graph.rooms[0]?.element,
  }
}

function clickAt(point: Point, { selectables } = planOf()): ElementRef | null {
  return planHitTest(selectables, point, TOLERANCE_MM)
}

function rectAround(center: Point, halfWidth: number, halfHeight: number): PlanBounds {
  return planBoundsOf([
    { x: center.x - halfWidth, y: center.y - halfHeight },
    { x: center.x + halfWidth, y: center.y + halfHeight },
  ]) as PlanBounds
}

describe('a click on a plan that has a bay', () => {
  it('selects the bay on the open stretch of its wall', () => {
    expect(clickAt({ x: 4000, y: 60 })).toEqual(BAY)
    expect(clickAt({ x: 4000, y: -60 })).toEqual(BAY)
  })

  it('selects the bay on the front facet and on a side facet', () => {
    expect(clickAt({ x: 4000, y: -600 })).toEqual(BAY)
    // The west side runs from (2800, 0) to (3400, -600), and its middle is (3100, -300).
    expect(clickAt({ x: 3100, y: -300 })).toEqual(BAY)
  })

  it('reaches the room on the floor inside the bay, as it does elsewhere in the room', () => {
    const plan = planOf()

    expect(plan.room).toBeDefined()
    expect(clickAt({ x: 4000, y: 3000 }, plan)).toEqual(plan.room)
    expect(clickAt({ x: 4000, y: -300 }, plan)).toEqual(plan.room)
  })

  it('selects a set-aside bay on its mark cut to the wall, and the wall elsewhere', () => {
    // The second bay would stand on the first, so it is set aside and is marked at 2400 to 3600.
    const setAside = southBay({ id: 'bay-2', position: 3000, width: 1200 })
    const plan = planOf([southBay(), setAside])

    expect(clickAt({ x: 2500, y: 0 }, plan)).toEqual({ kind: 'bay', id: 'bay-2' })
    expect(clickAt({ x: 1000, y: 0 }, plan)).toEqual({ kind: 'wall', id: 'south' })
  })
})

describe('a marquee that crosses a plan with a bay', () => {
  it('selects the bay when it crosses only the front facet', () => {
    const crossed = elementsCrossingRect(
      planOf().selectables,
      rectAround({ x: 4000, y: -650 }, 100, 40),
    )

    expect(crossed).toContainEqual(BAY)
  })

  it('selects the bay when it crosses only the open stretch', () => {
    const crossed = elementsCrossingRect(
      planOf().selectables,
      rectAround({ x: 4000, y: 0 }, 100, 20),
    )

    expect(crossed).toContainEqual(BAY)
  })

  it('does not select the bay when it lies on the floor inside the bay', () => {
    const plan = planOf()

    const crossed = elementsCrossingRect(
      plan.selectables,
      rectAround({ x: 4000, y: -300 }, 200, 100),
    )

    expect(crossed).not.toContainEqual(BAY)
    expect(crossed).toContainEqual(plan.room)
  })
})
