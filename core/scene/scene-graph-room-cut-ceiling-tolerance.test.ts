import { describe, expect, it } from 'vitest'
import { onlyRegion } from '../geometry/testing/region-fixtures'
import { chimneyKind } from './chimney-kind'
import { nodesOf } from './nodes-of'
import {
  GROUND,
  WIDE_ROOM,
  ceilingRegionsOf,
  floorWithWalls,
  graphsOf,
  projectOf,
  rectangleWalls,
  roomAt,
  stackEndingAt,
} from './room-cut-test-support'

const ROOM_CENTER = { x: 3000, y: 2000 }
// A ceiling with no exact decimal form, so that the snapped top of a stack ending at it can lie a hair above it.
const AWKWARD_CEILING_MM = 2438 + 2 / 3
const WITHIN_TOLERANCE_MM = 0.0005
const BEYOND_TOLERANCE_MM = 0.002
const TOP_PRECISION = 5

function houseWithStackAbove(heightAboveCeiling: number) {
  const walls = rectangleWalls(GROUND, { x: 0, y: 0 }, WIDE_ROOM)
  const floor = { ...floorWithWalls(GROUND, 0, walls), defaultCeilingHeight: AWKWARD_CEILING_MM }
  return projectOf([floor], [stackEndingAt('stack', ROOM_CENTER, heightAboveCeiling)])
}

describe('the ceiling of a room that a stack rises barely above', () => {
  it.each(graphsOf(houseWithStackAbove(WITHIN_TOLERANCE_MM)))(
    'stays whole when the stack is half a thousandth of a millimeter above it ($name)',
    ({ graph }) => {
      const room = roomAt(graph, GROUND, ROOM_CENTER)
      const [stack] = nodesOf(graph, chimneyKind)

      expect(stack!.top - room.ceilingHeight!).toBeCloseTo(WITHIN_TOLERANCE_MM, TOP_PRECISION)
      expect(onlyRegion(ceilingRegionsOf(room)).holes).toEqual([])
    },
  )

  it.each(graphsOf(houseWithStackAbove(BEYOND_TOLERANCE_MM)))(
    'opens when the stack is two thousandths of a millimeter above it ($name)',
    ({ graph }) => {
      const room = roomAt(graph, GROUND, ROOM_CENTER)
      const [stack] = nodesOf(graph, chimneyKind)

      expect(stack!.top - room.ceilingHeight!).toBeCloseTo(BEYOND_TOLERANCE_MM, TOP_PRECISION)
      expect(onlyRegion(ceilingRegionsOf(room)).holes).toHaveLength(1)
    },
  )
})
