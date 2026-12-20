import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, houseWall, southBay } from '../bay/bay-house-test-support'
import { createOpening } from '../model/factories'
import type { Bay } from '../model/bay'
import type { Floor } from '../model/types'
import { bayKind } from './bay-kind'
import { bayNodesOf } from './bay-scene-node-test-support'

const WALL_THICKNESS_MM = 150

/** A door of 900 on the south wall, from 6050 to 6950, in the way of any bay that slides back. */
const DOOR = createOpening({
  id: 'door-1',
  type: 'door',
  hostWallId: 'south',
  position: 6500,
  width: 900,
})

function setAsideNodeOf(floor: Floor) {
  const [node] = bayNodesOf(houseProject(floor))
  expect(node?.fits).toBe(false)
  return node!
}

function floorWithDoorAnd(bay: Bay): Floor {
  return { ...houseFloor([bay]), openings: [DOOR] }
}

function expectMarkOnTheWall(node: ReturnType<typeof setAsideNodeOf>, wallLength: number): void {
  expect(node.span.from).toBeGreaterThanOrEqual(0)
  expect(node.span.to).toBeLessThanOrEqual(wallLength)
  expect(node.span.to).toBeGreaterThan(node.span.from)
  for (const { x, y } of node.outline) {
    expect(x).toBeGreaterThanOrEqual(0)
    expect(x).toBeLessThanOrEqual(wallLength)
    expect(y).toBe(0)
  }
  const bounds = bayKind.bounds(node)
  expect(bounds.min.x).toBeGreaterThanOrEqual(-WALL_THICKNESS_MM)
  expect(bounds.max.x).toBeLessThanOrEqual(wallLength + WALL_THICKNESS_MM)
}

describe('the mark of a bay that is set aside because it would slide back onto a door', () => {
  // The south wall is 8000 long, the bay 2400 wide, and the door stands from 6050 to 6950.
  it.each([
    { label: 'far past the end of the wall', position: 20000 },
    { label: 'just past the end of the wall', position: 8000 },
  ])('stays on its wall when the bay is stored $label', ({ position }) => {
    const node = setAsideNodeOf(floorWithDoorAnd(southBay({ position, width: 2400 })))

    expectMarkOnTheWall(node, 8000)
  })

  it('can still be hit on the wall, and is not hit where the bay is stored', () => {
    const node = setAsideNodeOf(floorWithDoorAnd(southBay({ position: 20000, width: 2400 })))
    const middle = (node.span.from + node.span.to) / 2

    expect(bayKind.hitTest(node, { x: middle, y: 0 }, 50)).not.toBeNull()
    expect(bayKind.hitTest(node, { x: 20000, y: 0 }, 50)).toBeNull()
  })
})

describe('the mark of a bay that is wider than a wall that was shortened under it', () => {
  it('lies on the wall from end to end of what is left of it, not past either end', () => {
    // The bay is 2400 wide and the wall 2000 long.
    const south = houseWall('south', { x: 0, y: 0 }, { x: 2000, y: 0 })
    const floor = houseFloor([southBay({ position: 1000, width: 2400 })], {
      walls: houseFloor().walls.map((wall) => (wall.id === 'south' ? south : wall)),
    })

    expectMarkOnTheWall(setAsideNodeOf(floor), 2000)
  })
})
