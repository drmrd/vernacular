import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import type { RoofFascia } from './roof-eaves'
import { eavesAlone, fasciasOn, joinedEavesOf } from './joined-roof-eaves-test-support'
import {
  crossGableRoof,
  mainRoof,
  oneStory,
  roofOfCorners,
  twoStory,
  wingRoof,
} from './joined-roof-samples-test-support'

const MAIN_ID = mainRoof().id
const GABLE_ID = crossGableRoof().id
const FASCIA_BOTTOM_MM = 2300
const FASCIA_TOP_MM = 2500
const MAIN_WEST_EAVE_X_MM = -400
const MAIN_EAST_EAVE_X_MM = 10400
const MAIN_SOUTH_EAVE_Y_MM = -400
const GABLE_WEST_EAVE_X_MM = 2600
const GABLE_EAST_EAVE_X_MM = 7400
const GABLE_SOUTH_EAVE_Y_MM = -1300
const MAIN_FASCIA_PIECE_LENGTH_MM = 3000
const GABLE_FASCIA_PIECE_LENGTH_MM = 900

function lengthOf({ from, to }: RoofFascia): number {
  return Math.hypot(to.x - from.x, to.y - from.y)
}

function endpointsOf({ from, to }: RoofFascia): Point[] {
  return [from, to].sort((first, second) => first.x - second.x || first.y - second.y)
}

describe('joinedRoofEaves fascias of a cross gable on a hip roof', () => {
  const project = oneStory([mainRoof(), crossGableRoof()])

  it('cuts the south fascia of the main roof into the two spans on either side of the gable', () => {
    const uncut = fasciasOn(eavesAlone(project, MAIN_ID).fascias, 'south')
    const cut = fasciasOn(joinedEavesOf(project, MAIN_ID).fascias, 'south')

    expect(uncut).toHaveLength(1)
    expect(cut).toHaveLength(2)
    const [west, east] = cut.map(endpointsOf)
    expect(west).toEqual([
      { x: MAIN_WEST_EAVE_X_MM, y: MAIN_SOUTH_EAVE_Y_MM },
      { x: GABLE_WEST_EAVE_X_MM, y: MAIN_SOUTH_EAVE_Y_MM },
    ])
    expect(east).toEqual([
      { x: GABLE_EAST_EAVE_X_MM, y: MAIN_SOUTH_EAVE_Y_MM },
      { x: MAIN_EAST_EAVE_X_MM, y: MAIN_SOUTH_EAVE_Y_MM },
    ])
    for (const piece of cut) expect(lengthOf(piece)).toBeCloseTo(MAIN_FASCIA_PIECE_LENGTH_MM)
  })

  it('keeps the direction of every fascia it cuts, so that a cut fascia still faces outward', () => {
    const fascias = joinedEavesOf(project, MAIN_ID).fascias
    expect(fasciasOn(fascias, 'south').map(({ from, to }) => ({ from, to }))).toEqual([
      {
        from: { x: MAIN_WEST_EAVE_X_MM, y: MAIN_SOUTH_EAVE_Y_MM },
        to: { x: GABLE_WEST_EAVE_X_MM, y: MAIN_SOUTH_EAVE_Y_MM },
      },
      {
        from: { x: GABLE_EAST_EAVE_X_MM, y: MAIN_SOUTH_EAVE_Y_MM },
        to: { x: MAIN_EAST_EAVE_X_MM, y: MAIN_SOUTH_EAVE_Y_MM },
      },
    ])

    const gable = joinedEavesOf(project, GABLE_ID).fascias
    expect(fasciasOn(gable, 'east')[0]).toMatchObject({
      from: { x: GABLE_EAST_EAVE_X_MM, y: GABLE_SOUTH_EAVE_Y_MM },
      to: { x: GABLE_EAST_EAVE_X_MM, y: MAIN_SOUTH_EAVE_Y_MM },
    })
    expect(fasciasOn(gable, 'west')[0]).toMatchObject({
      from: { x: GABLE_WEST_EAVE_X_MM, y: MAIN_SOUTH_EAVE_Y_MM },
      to: { x: GABLE_WEST_EAVE_X_MM, y: GABLE_SOUTH_EAVE_Y_MM },
    })
  })

  it('keeps the height, roof, and edge of every fascia it cuts, on both roofs', () => {
    for (const roofId of [MAIN_ID, GABLE_ID]) {
      const alone = eavesAlone(project, roofId).fascias
      const joined = joinedEavesOf(project, roofId).fascias

      expect(joined.length).toBeGreaterThan(0)
      for (const fascia of joined) {
        const source = alone.find(({ edgeId }) => edgeId === fascia.edgeId)
        expect(fascia.bottom).toBe(FASCIA_BOTTOM_MM)
        expect(fascia.top).toBe(FASCIA_TOP_MM)
        expect(fascia).toMatchObject({
          roofId,
          bottom: source?.bottom,
          top: source?.top,
        })
      }
    }
    expect(fasciasOn(joinedEavesOf(project, MAIN_ID).fascias, 'south')).toHaveLength(2)
  })

  it('cuts only the south fascia of the main roof, and keeps its other fascias whole', () => {
    const joined = joinedEavesOf(project, MAIN_ID).fascias
    const alone = eavesAlone(project, MAIN_ID).fascias

    for (const edgeId of ['east', 'north', 'west']) {
      expect(fasciasOn(joined, edgeId)).toEqual(fasciasOn(alone, edgeId))
    }
  })

  it('stops each gable fascia at the eave of the main roof, on the side that stays outside', () => {
    const eaves = joinedEavesOf(project, GABLE_ID)

    for (const [edgeId, x] of [
      ['west', GABLE_WEST_EAVE_X_MM],
      ['east', GABLE_EAST_EAVE_X_MM],
    ] as const) {
      const fascias = fasciasOn(eaves.fascias, edgeId)
      expect(fascias).toHaveLength(1)
      expect(fascias.map(endpointsOf)).toEqual([
        [
          { x, y: GABLE_SOUTH_EAVE_Y_MM },
          { x, y: MAIN_SOUTH_EAVE_Y_MM },
        ],
      ])
      expect(fascias.map(lengthOf)[0]).toBeCloseTo(GABLE_FASCIA_PIECE_LENGTH_MM)
    }
  })
})

describe('joinedRoofEaves fascias of a wing under the main roof', () => {
  const project = twoStory()

  it('leaves the fascias of the wing and of the main roof as they are alone', () => {
    for (const roofId of [wingRoof().id, MAIN_ID]) {
      expect(joinedEavesOf(project, roofId).fascias).toEqual(eavesAlone(project, roofId).fascias)
    }
  })
})

describe('joinedRoofEaves fascias of a small gable inside the main roof', () => {
  const smallGable = roofOfCorners('roof-small', [
    { point: { x: 2000, y: 2000 }, kind: 'gable' },
    { point: { x: 4000, y: 2000 }, kind: 'eave' },
    { point: { x: 4000, y: 4000 }, kind: 'gable' },
    { point: { x: 2000, y: 4000 }, kind: 'eave' },
  ])
  const project = oneStory([mainRoof(), smallGable])

  it('drops a fascia that lies wholly inside another roof body', () => {
    expect(eavesAlone(project, smallGable.id).fascias).toHaveLength(2)
    expect(joinedEavesOf(project, smallGable.id).fascias).toEqual([])
  })
})
