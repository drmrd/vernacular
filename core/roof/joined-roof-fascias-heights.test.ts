import { describe, expect, it } from 'vitest'
import type { Roof } from '../model/roof'
import { fasciasOn, joinedEavesOf, rectangleRoofWithPlate } from './joined-roof-eaves-test-support'
import { oneStory } from './joined-roof-samples-test-support'

const LOW_BODY_ID = 'roof-low'
const HIGH_BODY_ID = 'roof-high'
const OVERHANG_MM = 400
const SOUTH_EAVE_Y_MM = -OVERHANG_MM
const LOW_PLATE_MM = 2700
const TOUCHING_HIGH_PLATE_MM = 2900
const SEPARATE_HIGH_PLATE_MM = 3300
const LOW_FASCIA_BOTTOM_MM = 2300
const LOW_FASCIA_TOP_MM = 2500
const TOUCHING_HIGH_FASCIA_BOTTOM_MM = 2500
const TOUCHING_HIGH_FASCIA_TOP_MM = 2700
const SEPARATE_HIGH_FASCIA_BOTTOM_MM = 2900
const SEPARATE_HIGH_FASCIA_TOP_MM = 3100
const DEPTH_MM = 4000
const LOW_WEST_X_MM = 0
const LOW_EAST_X_MM = 6000
const HIGH_WEST_X_MM = 3000
const HIGH_EAST_X_MM = 9000
const LOW_WEST_EAVE_X_MM = LOW_WEST_X_MM - OVERHANG_MM
const LOW_EAST_EAVE_X_MM = LOW_EAST_X_MM + OVERHANG_MM
const HIGH_WEST_EAVE_X_MM = HIGH_WEST_X_MM - OVERHANG_MM
const HIGH_EAST_EAVE_X_MM = HIGH_EAST_X_MM + OVERHANG_MM

const BOTH_ORDERS = [
  { name: 'low body first', order: (low: Roof, high: Roof) => [low, high] },
  { name: 'high body first', order: (low: Roof, high: Roof) => [high, low] },
]

const HIGH_BODIES = [
  {
    heights: 'meeting end to end',
    plate: TOUCHING_HIGH_PLATE_MM,
    bottom: TOUCHING_HIGH_FASCIA_BOTTOM_MM,
    top: TOUCHING_HIGH_FASCIA_TOP_MM,
  },
  {
    heights: 'apart',
    plate: SEPARATE_HIGH_PLATE_MM,
    bottom: SEPARATE_HIGH_FASCIA_BOTTOM_MM,
    top: SEPARATE_HIGH_FASCIA_TOP_MM,
  },
]

const HEIGHT_CASES = BOTH_ORDERS.flatMap((ordering) =>
  HIGH_BODIES.map((highBody) => ({ ...ordering, ...highBody })),
)

function lowBody(plateHeight: number): Roof {
  return rectangleRoofWithPlate(
    LOW_BODY_ID,
    { southWest: { x: LOW_WEST_X_MM, y: 0 }, northEast: { x: LOW_EAST_X_MM, y: DEPTH_MM } },
    plateHeight,
  )
}

function highBody(plateHeight: number): Roof {
  return rectangleRoofWithPlate(
    HIGH_BODY_ID,
    { southWest: { x: HIGH_WEST_X_MM, y: 0 }, northEast: { x: HIGH_EAST_X_MM, y: DEPTH_MM } },
    plateHeight,
  )
}

function southBoards(project: ReturnType<typeof oneStory>, roofId: string) {
  return fasciasOn(joinedEavesOf(project, roofId).fascias, 'south').map(
    ({ from, to, bottom, top }) => ({ fromX: from.x, toX: to.x, y: from.y, bottom, top }),
  )
}

describe.each(HEIGHT_CASES)(
  'joinedRoofEaves south fascias on one plan line with fascia heights $heights, with $name',
  ({ order, plate, bottom, top }) => {
    const project = oneStory(order(lowBody(LOW_PLATE_MM), highBody(plate)))

    it('keeps the whole south fascia of the low body', () => {
      expect(southBoards(project, LOW_BODY_ID)).toEqual([
        {
          fromX: LOW_WEST_EAVE_X_MM,
          toX: LOW_EAST_EAVE_X_MM,
          y: SOUTH_EAVE_Y_MM,
          bottom: LOW_FASCIA_BOTTOM_MM,
          top: LOW_FASCIA_TOP_MM,
        },
      ])
    })

    it('keeps the whole south fascia of the high body', () => {
      expect(southBoards(project, HIGH_BODY_ID)).toEqual([
        {
          fromX: HIGH_WEST_EAVE_X_MM,
          toX: HIGH_EAST_EAVE_X_MM,
          y: SOUTH_EAVE_Y_MM,
          bottom,
          top,
        },
      ])
    })
  },
)

describe.each([
  {
    name: 'low body first',
    order: (low: Roof, high: Roof) => [low, high],
    lowBoard: [{ fromX: LOW_WEST_EAVE_X_MM, toX: LOW_EAST_EAVE_X_MM }],
    highBoard: [{ fromX: LOW_EAST_EAVE_X_MM, toX: HIGH_EAST_EAVE_X_MM }],
  },
  {
    name: 'high body first',
    order: (low: Roof, high: Roof) => [high, low],
    lowBoard: [{ fromX: LOW_WEST_EAVE_X_MM, toX: HIGH_WEST_EAVE_X_MM }],
    highBoard: [{ fromX: HIGH_WEST_EAVE_X_MM, toX: HIGH_EAST_EAVE_X_MM }],
  },
])(
  'joinedRoofEaves south fascias on one plan line at the same height, with $name',
  ({ order, lowBoard, highBoard }) => {
    const project = oneStory(order(lowBody(LOW_PLATE_MM), highBody(LOW_PLATE_MM)))
    const spansOf = (roofId: string) =>
      southBoards(project, roofId).map(({ fromX, toX }) => ({ fromX, toX }))

    it('keeps one board over the shared stretch, whole for the body listed first', () => {
      expect(spansOf(LOW_BODY_ID)).toEqual(lowBoard)
      expect(spansOf(HIGH_BODY_ID)).toEqual(highBoard)
    })
  },
)
