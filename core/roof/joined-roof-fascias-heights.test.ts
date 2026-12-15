import { describe, expect, it } from 'vitest'
import type { Roof } from '../model/roof'
import type { Floor, Project } from '../model/types'
import { fasciasOn, joinedEavesOf, rectangleRoofWithPlate } from './joined-roof-eaves-test-support'
import { oneStory, sampleFloor } from './joined-roof-samples-test-support'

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

const PARTIAL_HIGH_PLATE_MM = 2800
const PARTIAL_HIGH_FASCIA_BOTTOM_MM = 2400
const PARTIAL_HIGH_FASCIA_TOP_MM = 2600
const JUST_ABOVE_TOLERANCE_HIGH_PLATE_MM = 2899.998
const INSIDE_TOLERANCE_HIGH_PLATE_MM = 2899.9995
const TOUCHING_RAISE_MM = 200
const GAPPED_RAISE_MM = 3000
const OVERLAPPING_RAISE_MM = 400
const OVERLAPPING_LOCAL_PLATE_MM = 2300
const OVERLAPPING_LOCAL_FASCIA_BOTTOM_MM = 1900
const OVERLAPPING_LOCAL_FASCIA_TOP_MM = 2100
const SUNKEN_FLOOR_ELEVATION_MM = -400
const SUNKEN_LOCAL_PLATE_MM = 3100
const SUNKEN_LOCAL_FASCIA_BOTTOM_MM = 2700
const SUNKEN_LOCAL_FASCIA_TOP_MM = 2900

const WHOLE_LOW = { fromX: LOW_WEST_EAVE_X_MM, toX: LOW_EAST_EAVE_X_MM }
const WHOLE_HIGH = { fromX: HIGH_WEST_EAVE_X_MM, toX: HIGH_EAST_EAVE_X_MM }
const LOW_CUT_AT_HIGH = { fromX: LOW_WEST_EAVE_X_MM, toX: HIGH_WEST_EAVE_X_MM }
const HIGH_CUT_AT_LOW = { fromX: LOW_EAST_EAVE_X_MM, toX: HIGH_EAST_EAVE_X_MM }

function spansOf(project: Pick<Project, 'floors'>, roofId: string) {
  return southBoards(project, roofId).map(({ fromX, toX }) => ({ fromX, toX }))
}

describe.each([
  {
    name: 'low body first',
    order: (first: Roof, second: Roof) => [first, second],
    low: WHOLE_LOW,
    high: WHOLE_HIGH,
  },
  {
    name: 'high body first',
    order: (first: Roof, second: Roof) => [second, first],
    low: LOW_CUT_AT_HIGH,
    high: WHOLE_HIGH,
  },
])(
  'joinedRoofEaves south fascias on one plan line overlapping in part of their height, with $name',
  ({ order, low, high }) => {
    const project = oneStory(order(lowBody(LOW_PLATE_MM), highBody(PARTIAL_HIGH_PLATE_MM)))

    it('cuts the lower board only where the higher body is listed first, each at its own height', () => {
      expect(spansOf(project, LOW_BODY_ID)).toEqual([low])
      expect(spansOf(project, HIGH_BODY_ID)).toEqual([high])
      expect(southBoards(project, HIGH_BODY_ID)[0]).toMatchObject({
        bottom: PARTIAL_HIGH_FASCIA_BOTTOM_MM,
        top: PARTIAL_HIGH_FASCIA_TOP_MM,
      })
    })
  },
)

describe.each([
  { name: 'just above', plate: JUST_ABOVE_TOLERANCE_HIGH_PLATE_MM, low: LOW_CUT_AT_HIGH },
  { name: 'inside', plate: INSIDE_TOLERANCE_HIGH_PLATE_MM, low: WHOLE_LOW },
])(
  'joinedRoofEaves south fascias with a height overlap $name the length tolerance, high body first',
  ({ plate, low }) => {
    const project = oneStory([highBody(plate), lowBody(LOW_PLATE_MM)])

    it('cuts the low board only where the overlap exceeds the tolerance', () => {
      expect(spansOf(project, LOW_BODY_ID)).toEqual([low])
      expect(spansOf(project, HIGH_BODY_ID)).toEqual([WHOLE_HIGH])
    })
  },
)

function upperFloorProject(
  floorOrder: 'ground first' | 'upper first',
  raise: number,
  plate: number,
) {
  const ground = sampleFloor('ground', 0, { roofs: [lowBody(LOW_PLATE_MM)] })
  const upper = sampleFloor('upper', raise, { roofs: [highBody(plate)] })
  const floors: Floor[] = floorOrder === 'ground first' ? [ground, upper] : [upper, ground]
  return { floors }
}

describe.each(['ground first', 'upper first'] as const)(
  'joinedRoofEaves south fascias of bodies on floors of different elevations, %s',
  (floorOrder) => {
    it.each([
      { heights: 'meeting end to end', raise: TOUCHING_RAISE_MM },
      { heights: 'apart', raise: GAPPED_RAISE_MM },
    ])('keeps both whole boards when the heights above one level are $heights', ({ raise }) => {
      const project = upperFloorProject(floorOrder, raise, LOW_PLATE_MM)

      expect(spansOf(project, LOW_BODY_ID)).toEqual([WHOLE_LOW])
      expect(spansOf(project, HIGH_BODY_ID)).toEqual([WHOLE_HIGH])
    })

    it('keeps the shared stretch on the body listed first when the heights above one level overlap', () => {
      const project = upperFloorProject(
        floorOrder,
        OVERLAPPING_RAISE_MM,
        OVERLAPPING_LOCAL_PLATE_MM,
      )
      const groundFirst = floorOrder === 'ground first'

      expect(spansOf(project, LOW_BODY_ID)).toEqual([groundFirst ? WHOLE_LOW : LOW_CUT_AT_HIGH])
      expect(spansOf(project, HIGH_BODY_ID)).toEqual([groundFirst ? HIGH_CUT_AT_LOW : WHOLE_HIGH])
      expect(southBoards(project, HIGH_BODY_ID)[0]).toMatchObject({
        bottom: OVERLAPPING_LOCAL_FASCIA_BOTTOM_MM,
        top: OVERLAPPING_LOCAL_FASCIA_TOP_MM,
      })
    })
  },
)

describe.each(['ground first', 'sunken first'] as const)(
  'joinedRoofEaves south fascias of a body on a floor below the ground, %s',
  (floorOrder) => {
    it('keeps the shared stretch on the body listed first when the heights above one level overlap', () => {
      const ground = sampleFloor('ground', 0, { roofs: [lowBody(LOW_PLATE_MM)] })
      const sunken = sampleFloor('sunken', SUNKEN_FLOOR_ELEVATION_MM, {
        roofs: [highBody(SUNKEN_LOCAL_PLATE_MM)],
      })
      const project = {
        floors: floorOrder === 'ground first' ? [ground, sunken] : [sunken, ground],
      }
      const groundFirst = floorOrder === 'ground first'

      expect(spansOf(project, LOW_BODY_ID)).toEqual([groundFirst ? WHOLE_LOW : LOW_CUT_AT_HIGH])
      expect(spansOf(project, HIGH_BODY_ID)).toEqual([groundFirst ? HIGH_CUT_AT_LOW : WHOLE_HIGH])
      expect(southBoards(project, HIGH_BODY_ID)[0]).toMatchObject({
        bottom: SUNKEN_LOCAL_FASCIA_BOTTOM_MM,
        top: SUNKEN_LOCAL_FASCIA_TOP_MM,
      })
    })
  },
)
