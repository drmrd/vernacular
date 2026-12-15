import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import type { Roof } from '../model/roof'
import type { RoofFascia } from './roof-eaves'
import { eavesAlone, fasciasOn, joinedEavesOf, soffitsOn } from './joined-roof-eaves-test-support'
import {
  hasVertexNear,
  legARoof,
  legBRoof,
  mainRoof,
  oneStory,
  roofOfCorners,
} from './joined-roof-samples-test-support'

const LEG_A_ID = legARoof().id
const LEG_B_ID = legBRoof().id
const EAVE_MM = 400
const LEG_A_WIDTH_MM = 10000
const LEG_A_DEPTH_MM = 6000
const LEG_B_DEPTH_MM = 10000
const WEST_EAVE_X_MM = -EAVE_MM
const SOUTH_EAVE_Y_MM = -EAVE_MM
const LEG_A_EAST_EAVE_X_MM = LEG_A_WIDTH_MM + EAVE_MM
const LEG_A_NORTH_EAVE_Y_MM = LEG_A_DEPTH_MM + EAVE_MM
const LEG_B_NORTH_EAVE_Y_MM = LEG_B_DEPTH_MM + EAVE_MM
const WEST_WALL_X_MM = 0
const GRAZE_DEPTH_MM = 0.0005
const REACHING_DEPTH_MM = 0.0006
const DIAMOND_RADIUS_MM = 2000
const DIAMOND_X_MM = 5000

function ends({ from, to }: RoofFascia): { from: Point; to: Point } {
  return { from, to }
}

function rectangle(id: string, southWest: Point, northEast: Point) {
  return roofOfCorners(id, [
    { point: southWest, kind: 'eave' },
    { point: { x: northEast.x, y: southWest.y }, kind: 'eave' },
    { point: northEast, kind: 'eave' },
    { point: { x: southWest.x, y: northEast.y }, kind: 'eave' },
  ])
}

describe('joinedRoofEaves fascias of two legs whose south and west eave lines coincide', () => {
  const project = oneStory([legARoof(), legBRoof()])

  it('keeps the south and west fascias of the leg that keeps the shared soffits whole', () => {
    const joined = joinedEavesOf(project, LEG_A_ID).fascias
    const alone = eavesAlone(project, LEG_A_ID).fascias

    for (const edgeId of ['south', 'west']) {
      expect(fasciasOn(joined, edgeId)).toHaveLength(1)
      expect(fasciasOn(joined, edgeId)).toEqual(fasciasOn(alone, edgeId))
    }
    expect(fasciasOn(joined, 'south').map(ends)).toEqual([
      {
        from: { x: WEST_EAVE_X_MM, y: SOUTH_EAVE_Y_MM },
        to: { x: LEG_A_EAST_EAVE_X_MM, y: SOUTH_EAVE_Y_MM },
      },
    ])
  })

  it('drops the south fascia of the other leg, which lies wholly on the shared line', () => {
    expect(fasciasOn(joinedEavesOf(project, LEG_B_ID).fascias, 'south')).toEqual([])
  })

  it('keeps only the part past the shared line of the west fascia of the other leg', () => {
    const west = fasciasOn(joinedEavesOf(project, LEG_B_ID).fascias, 'west')

    expect(west.map(ends)).toEqual([
      {
        from: { x: WEST_EAVE_X_MM, y: LEG_B_NORTH_EAVE_Y_MM },
        to: { x: WEST_EAVE_X_MM, y: LEG_A_NORTH_EAVE_Y_MM },
      },
    ])
  })

  it('keeps a board only where the same leg keeps the soffit behind it', () => {
    const legA = joinedEavesOf(project, LEG_A_ID)
    const legB = joinedEavesOf(project, LEG_B_ID)

    expect(soffitsOn(legA, 'south').length).toBeGreaterThan(0)
    expect(fasciasOn(legA.fascias, 'south').length).toBeGreaterThan(0)
    expect(soffitsOn(legB, 'south')).toEqual([])
    expect(fasciasOn(legB.fascias, 'south')).toEqual([])
    const [westSoffit] = soffitsOn(legB, 'west')
    expect(
      hasVertexNear(westSoffit?.corners ?? [], { x: WEST_EAVE_X_MM, y: LEG_A_NORTH_EAVE_Y_MM }),
    ).toBe(true)
    expect(
      hasVertexNear(westSoffit?.corners ?? [], { x: WEST_WALL_X_MM, y: LEG_A_NORTH_EAVE_Y_MM }),
    ).toBe(true)
  })
})

describe('joinedRoofEaves fascias of two roofs back to back on one eave line', () => {
  const NORTH_BODY_ID = 'roof-north'
  const SOUTH_BODY_ID = 'roof-south'
  const NORTH_WEST_EAVE_X_MM = 1600
  const NORTH_EAST_EAVE_X_MM = 8400
  const project = oneStory([
    rectangle(NORTH_BODY_ID, { x: 0, y: 0 }, { x: LEG_A_WIDTH_MM, y: LEG_A_DEPTH_MM }),
    rectangle(SOUTH_BODY_ID, { x: 2000, y: -6800 }, { x: 8000, y: -800 }),
  ])

  it('drops the fascia of the south roof that faces the north roof', () => {
    expect(fasciasOn(joinedEavesOf(project, SOUTH_BODY_ID).fascias, 'north')).toEqual([])
  })

  it('keeps only the spans beyond the south roof of the south fascia of the north roof', () => {
    const south = fasciasOn(joinedEavesOf(project, NORTH_BODY_ID).fascias, 'south')

    expect(south.map(ends)).toEqual([
      {
        from: { x: WEST_EAVE_X_MM, y: SOUTH_EAVE_Y_MM },
        to: { x: NORTH_WEST_EAVE_X_MM, y: SOUTH_EAVE_Y_MM },
      },
      {
        from: { x: NORTH_EAST_EAVE_X_MM, y: SOUTH_EAVE_Y_MM },
        to: { x: LEG_A_EAST_EAVE_X_MM, y: SOUTH_EAVE_Y_MM },
      },
    ])
  })

  it('keeps whole the fascias of a roof that only touch the other roof at one end', () => {
    const joined = joinedEavesOf(project, SOUTH_BODY_ID).fascias
    const alone = eavesAlone(project, SOUTH_BODY_ID).fascias

    for (const edgeId of ['south', 'east', 'west']) {
      expect(fasciasOn(joined, edgeId)).toHaveLength(1)
      expect(fasciasOn(joined, edgeId)).toEqual(fasciasOn(alone, edgeId))
    }
  })
})

function diamondRoof(grazeDepth: number): ReturnType<typeof roofOfCorners> {
  const top = SOUTH_EAVE_Y_MM - EAVE_MM * Math.SQRT2 + grazeDepth
  return roofOfCorners('roof-diamond', [
    { point: { x: DIAMOND_X_MM, y: top }, kind: 'eave' },
    { point: { x: DIAMOND_X_MM + DIAMOND_RADIUS_MM, y: top - DIAMOND_RADIUS_MM }, kind: 'eave' },
    { point: { x: DIAMOND_X_MM, y: top - 2 * DIAMOND_RADIUS_MM }, kind: 'eave' },
    { point: { x: DIAMOND_X_MM - DIAMOND_RADIUS_MM, y: top - DIAMOND_RADIUS_MM }, kind: 'eave' },
  ])
}

describe('joinedRoofEaves fascias where a corner of another roof only grazes the fascia line', () => {
  it('leaves the fascia as one piece when the corner reaches over it by the tolerance', () => {
    const project = oneStory([mainRoof(), diamondRoof(GRAZE_DEPTH_MM)])
    const joined = fasciasOn(joinedEavesOf(project, mainRoof().id).fascias, 'south')

    expect(joined).toEqual(fasciasOn(eavesAlone(project, mainRoof().id).fascias, 'south'))
    expect(joined).toHaveLength(1)
  })

  it('cuts the fascia at the corner once it reaches over the line by more than the tolerance', () => {
    const project = oneStory([mainRoof(), diamondRoof(REACHING_DEPTH_MM)])
    const joined = fasciasOn(joinedEavesOf(project, mainRoof().id).fascias, 'south')

    expect(joined.map(ends)).toEqual([
      {
        from: { x: WEST_EAVE_X_MM, y: SOUTH_EAVE_Y_MM },
        to: { x: DIAMOND_X_MM - REACHING_DEPTH_MM, y: SOUTH_EAVE_Y_MM },
      },
      {
        from: { x: DIAMOND_X_MM + REACHING_DEPTH_MM, y: SOUTH_EAVE_Y_MM },
        to: { x: LEG_A_EAST_EAVE_X_MM, y: SOUTH_EAVE_Y_MM },
      },
    ])
  })
})

const LOW_GABLE_ID = 'roof-low'
const HIGH_HIP_ID = 'roof-high'
const GABLE_WIDTH_MM = 6000
const GABLE_DEPTH_MM = 4000
const RAKE_MM = 300
const HIP_EAST_X_MM = 8000

function lowGableRoof() {
  return roofOfCorners(LOW_GABLE_ID, [
    { point: { x: 0, y: 0 }, kind: 'eave' },
    { point: { x: GABLE_WIDTH_MM, y: 0 }, kind: 'gable' },
    { point: { x: GABLE_WIDTH_MM, y: GABLE_DEPTH_MM }, kind: 'eave' },
    { point: { x: 0, y: GABLE_DEPTH_MM }, kind: 'gable' },
  ])
}

function highHipWithWestPlateAt(westX: number, southY: number, northY: number) {
  return rectangle(HIGH_HIP_ID, { x: westX, y: southY }, { x: HIP_EAST_X_MM, y: northY })
}

function westSpans(project: ReturnType<typeof oneStory>) {
  return fasciasOn(joinedEavesOf(project, HIGH_HIP_ID).fascias, 'west').map(({ from, to }) => ({
    x: from.x,
    fromY: Math.min(from.y, to.y),
    toY: Math.max(from.y, to.y),
  }))
}

const BOTH_ORDERS = [
  { name: 'low body first', order: (low: Roof, high: Roof) => [low, high] },
  { name: 'high body first', order: (low: Roof, high: Roof) => [high, low] },
]

describe.each(BOTH_ORDERS)(
  'joinedRoofEaves west fascia of a high body beside a low gable body with $name',
  ({ order }) => {
    const GABLE_WALL_PLATE_X_MM = 400
    const GABLE_WALL_PLATE_SOUTH_Y_MM = 1000
    const GABLE_WALL_PLATE_NORTH_Y_MM = 3000
    const RAKE_PLATE_X_MM = 100
    const RAKE_PLATE_SOUTH_Y_MM = -3000
    const RAKE_PLATE_NORTH_Y_MM = 2000

    it('keeps whole the fascia that lies on the gable wall line when the other body has no fascia there', () => {
      const project = oneStory(
        order(
          lowGableRoof(),
          highHipWithWestPlateAt(
            GABLE_WALL_PLATE_X_MM,
            GABLE_WALL_PLATE_SOUTH_Y_MM,
            GABLE_WALL_PLATE_NORTH_Y_MM,
          ),
        ),
      )

      expect(westSpans(project)).toEqual([
        {
          x: GABLE_WALL_PLATE_X_MM - EAVE_MM,
          fromY: GABLE_WALL_PLATE_SOUTH_Y_MM - EAVE_MM,
          toY: GABLE_WALL_PLATE_NORTH_Y_MM + EAVE_MM,
        },
      ])
    })

    it('keeps whole the fascia that lies on the end of the rake band of the gable body', () => {
      const project = oneStory(
        order(
          lowGableRoof(),
          highHipWithWestPlateAt(RAKE_PLATE_X_MM, RAKE_PLATE_SOUTH_Y_MM, RAKE_PLATE_NORTH_Y_MM),
        ),
      )

      expect(RAKE_PLATE_X_MM - EAVE_MM).toBe(-RAKE_MM)
      expect(westSpans(project)).toEqual([
        {
          x: -RAKE_MM,
          fromY: RAKE_PLATE_SOUTH_Y_MM - EAVE_MM,
          toY: RAKE_PLATE_NORTH_Y_MM + EAVE_MM,
        },
      ])
    })
  },
)
