import { describe, expect, it } from 'vitest'
import {
  eavesAlone,
  fasciasOn,
  joinedEavesOf,
  rectangleRoofWithPlate,
} from './joined-roof-eaves-test-support'
import { bothOrders, turned } from './joined-roof-gutter-runs-test-support'
import {
  crossGableRoof,
  mainRoof,
  oneStory,
  roofOfCorners,
  sampleFloor,
  UPPER_FLOOR_ELEVATION_MM,
} from './joined-roof-samples-test-support'
import { expectEaveEnds, turnedBack } from './roof-eave-ends-test-support'

const at = (x: number, y: number, height: number) => ({ x, y, height })

/** A gable roof whose east eave line, x = 2800, crosses the south-west end of the cross gable. */
function gableToTheWest() {
  return roofOfCorners('roof-west', [
    { point: { x: -1600, y: -5000 }, kind: 'gable' },
    { point: { x: 2400, y: -5000 }, kind: 'eave' },
    { point: { x: 2400, y: 1000 }, kind: 'gable' },
    { point: { x: -1600, y: 1000 }, kind: 'eave' },
  ])
}

describe('joinedRoofEaves an eave end that reaches into the eave overhang of an earlier roof', () => {
  it('keeps the part outside that overhang, though the earlier roof has ends of its own', () => {
    const project = oneStory([gableToTheWest(), crossGableRoof()])

    const joined = joinedEavesOf(project, crossGableRoof().id)

    const southWestEnds = joined.eaveEnds.filter(
      ({ edgeId, kind, corners }) =>
        edgeId === 'west' && kind === 'end' && corners.every(({ y }) => y < 0),
    )
    expectEaveEnds(southWestEnds, [
      {
        edgeId: 'west',
        kind: 'end',
        corners: [
          at(2800, -1300, 2300),
          at(3000, -1300, 2300),
          at(3000, -1300, 2700),
          at(2800, -1300, 2600),
        ],
      },
    ])
  })
})

/** A gable roof south of the main roof, its north gable wall on the line of the south eave. */
function gableAgainstTheSouthEave() {
  return roofOfCorners('roof-south', [
    { point: { x: 5400, y: -4000 }, kind: 'gable' },
    { point: { x: 11000, y: -4000 }, kind: 'eave' },
    { point: { x: 11000, y: -400 }, kind: 'gable' },
    { point: { x: 5400, y: -400 }, kind: 'eave' },
  ])
}

describe('joinedRoofEaves a fascia that lies in part on a side of another roof', () => {
  it('drops the part where the other roof stands just outside it and keeps the rest', () => {
    const project = oneStory([mainRoof(), gableAgainstTheSouthEave()])

    const south = fasciasOn(joinedEavesOf(project, mainRoof().id).fascias, 'south')

    expect(south).toHaveLength(1)
    const [west, east] = [south[0]!.from.x, south[0]!.to.x].sort((a, b) => a - b)
    expect(west).toBeCloseTo(-400)
    expect(east).toBeCloseTo(5000)
  })
})

/** The plate height that puts a roof of the ground floor level with one of the floor above. */
const PLATE_LEVEL_WITH_THE_UPPER_FLOOR_MM = UPPER_FLOOR_ELEVATION_MM + 2700

describe('joinedRoofEaves one eave end that roofs of two floors have at one world height', () => {
  it('draws it once, on the roof that comes first', () => {
    const below = {
      ...crossGableRoof(),
      id: 'roof-below',
      plateHeight: PLATE_LEVEL_WITH_THE_UPPER_FLOOR_MM,
    }
    const project = {
      floors: [
        sampleFloor('ground', 0, { roofs: [below] }),
        sampleFloor('upper', UPPER_FLOOR_ELEVATION_MM, { roofs: [crossGableRoof()] }),
      ],
    }

    const first = joinedEavesOf(project, below.id)

    expect(first.eaveEnds).toEqual(eavesAlone(project, below.id).eaveEnds)
    expect(first.eaveEnds).toHaveLength(8)
    expect(joinedEavesOf(project, crossGableRoof().id).eaveEnds).toEqual([])
  })
})

/** A gable roof whose west rake line is x = -300, with eaves to the south and north. */
const gabled = roofOfCorners('roof-gabled', [
  { point: { x: 0, y: 0 }, kind: 'eave' },
  { point: { x: 10000, y: 0 }, kind: 'gable' },
  { point: { x: 10000, y: 8000 }, kind: 'eave' },
  { point: { x: 0, y: 8000 }, kind: 'gable' },
])

/** A tall body outside that rake line, against the middle of the south eave end. */
const post = {
  ...rectangleRoofWithPlate(
    'roof-post',
    { southWest: { x: -3000, y: -300 }, northEast: { x: -300, y: -100 } },
    4000,
  ),
  overhang: 0,
}

/** The part of the south end of the gabled roof from `northY` to `southY`, seen from the west. */
function westEndPart(northY: number, southY: number) {
  const top = (y: number): number => 2700 + y / 2
  return {
    edgeId: 'south',
    kind: 'end' as const,
    corners: [
      at(-300, northY, 2300),
      at(-300, southY, 2300),
      at(-300, southY, top(southY)),
      at(-300, northY, top(northY)),
    ],
  }
}

describe('joinedRoofEaves a tall body against the middle part of an eave end', () => {
  it.each([0, 17])(
    'keeps the parts of the end on both sides of the body, turned by %i degrees',
    (degrees) => {
      for (const project of bothOrders(turned(gabled, degrees), turned(post, degrees))) {
        const ends = turnedBack(joinedEavesOf(project, gabled.id).eaveEnds, degrees)

        expectEaveEnds(
          ends.filter(({ corners }) => corners.every(({ x, y }) => x < 0 && y < 100)),
          [westEndPart(0, -100), westEndPart(-300, -400)],
        )
      }
    },
  )
})
