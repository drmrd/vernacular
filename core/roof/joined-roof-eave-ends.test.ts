import { describe, expect, it } from 'vitest'
import {
  cornerTriples,
  eaveEndsAt,
  eavesAlone,
  joinedEavesOf,
} from './joined-roof-eaves-test-support'
import {
  crossGableRoof,
  mainRoof,
  oneStory,
  sampleFloor,
  twoStory,
  UPPER_FLOOR_ELEVATION_MM,
  wingRoof,
} from './joined-roof-samples-test-support'
import { turned } from './joined-roof-gutter-runs-test-support'
import { expectEaveEnds, turnedBack, type ExpectedEnd } from './roof-eave-ends-test-support'
import type { RoofEaveEnd } from './roof-eaves'

const GABLE_ID = crossGableRoof().id
const WING_ID = wingRoof().id
const GABLE_SOUTH_RAKE_CORNER_Y_MM = -1300
const GABLE_NORTH_RAKE_CORNER_Y_MM = 3300
const WING_NORTH_RAKE_CORNER_Y_MM = 10300
const HOUSE_NORTH_WALL_Y_MM = 6000
const WING_SIDE_EAVES = 2
const EAVES_PER_RAKE_CORNER_PAIR = 4

/** The `end` and `return` at both the east and west rake corners on the south line of the gable. */
const SOUTH_RAKE_CORNER_PARTS = [
  [
    'east-end',
    [
      [7400, -1300, 2500],
      [7000, -1300, 2700],
      [7000, -1300, 2300],
      [7400, -1300, 2300],
    ],
  ],
  [
    'east-return',
    [
      [7000, -1300, 2700],
      [7000, -1000, 2700],
      [7000, -1000, 2300],
      [7000, -1300, 2300],
    ],
  ],
  [
    'west-end',
    [
      [2600, -1300, 2300],
      [3000, -1300, 2300],
      [3000, -1300, 2700],
      [2600, -1300, 2500],
    ],
  ],
  [
    'west-return',
    [
      [3000, -1300, 2300],
      [3000, -1000, 2300],
      [3000, -1000, 2700],
      [3000, -1300, 2700],
    ],
  ],
] as const

const NORTH_RAKE_CORNER_PARTS = [
  [
    'east-end',
    [
      [7400, 3300, 2300],
      [7000, 3300, 2300],
      [7000, 3300, 2700],
      [7400, 3300, 2500],
    ],
  ],
  [
    'east-return',
    [
      [7000, 3300, 2300],
      [7000, 3000, 2300],
      [7000, 3000, 2700],
      [7000, 3300, 2700],
    ],
  ],
  [
    'west-end',
    [
      [2600, 3300, 2500],
      [3000, 3300, 2700],
      [3000, 3300, 2300],
      [2600, 3300, 2300],
    ],
  ],
  [
    'west-return',
    [
      [3000, 3300, 2700],
      [3000, 3000, 2700],
      [3000, 3000, 2300],
      [3000, 3300, 2300],
    ],
  ],
] as const

const WING_NORTH_RAKE_CORNER_PARTS = [
  [
    'east-end',
    [
      [7400, 10300, 2300],
      [7000, 10300, 2300],
      [7000, 10300, 2700],
      [7400, 10300, 2500],
    ],
  ],
  [
    'east-return',
    [
      [7000, 10300, 2300],
      [7000, 10000, 2300],
      [7000, 10000, 2700],
      [7000, 10300, 2700],
    ],
  ],
  [
    'west-end',
    [
      [2600, 10300, 2500],
      [3000, 10300, 2700],
      [3000, 10300, 2300],
      [2600, 10300, 2300],
    ],
  ],
  [
    'west-return',
    [
      [3000, 10300, 2700],
      [3000, 10000, 2700],
      [3000, 10000, 2300],
      [3000, 10300, 2300],
    ],
  ],
] as const

type Parts = ReadonlyArray<readonly [string, readonly (readonly number[])[]]>

function partsAt(eaves: Parameters<typeof eaveEndsAt>[0], y: number): Array<[string, number[][]]> {
  return eaveEndsAt(eaves, y).map((end) => [`${end.edgeId}-${end.kind}`, cornerTriples(end)])
}

function expectedParts(parts: Parts): Array<[string, number[][]]> {
  return parts.map(([name, corners]) => [name, corners.map((corner) => [...corner])])
}

describe('joinedRoofEaves eave ends of a cross gable on a hip roof', () => {
  const project = oneStory([mainRoof(), crossGableRoof()])

  it('gives the gable alone an end and a return at each of its four rake corners', () => {
    const alone = eavesAlone(project, GABLE_ID)

    expect(alone.eaveEnds).toHaveLength(2 * EAVES_PER_RAKE_CORNER_PAIR)
    expect(partsAt(alone, GABLE_SOUTH_RAKE_CORNER_Y_MM)).toEqual(
      expectedParts(SOUTH_RAKE_CORNER_PARTS),
    )
    expect(partsAt(alone, GABLE_NORTH_RAKE_CORNER_Y_MM)).toEqual(
      expectedParts(NORTH_RAKE_CORNER_PARTS),
    )
  })

  it('keeps the gable ends and returns at the south corners and drops those inside the main roof', () => {
    const joined = joinedEavesOf(project, GABLE_ID)

    expect(partsAt(joined, GABLE_SOUTH_RAKE_CORNER_Y_MM)).toEqual(
      expectedParts(SOUTH_RAKE_CORNER_PARTS),
    )
    expect(partsAt(joined, GABLE_NORTH_RAKE_CORNER_Y_MM)).toEqual([])
    expect(joined.eaveEnds).toHaveLength(EAVES_PER_RAKE_CORNER_PAIR)
  })
})

describe('joinedRoofEaves eave ends of a wing under the main roof', () => {
  const project = twoStory()

  it('gives the wing alone a back on the line of the house wall for each of its side eaves', () => {
    const alone = eavesAlone(project, WING_ID)

    const backs = partsAt(alone, HOUSE_NORTH_WALL_Y_MM)
    expect(backs.map(([name]) => name)).toEqual(['east-end', 'west-end'])
    expect(alone.eaveEnds).toHaveLength(EAVES_PER_RAKE_CORNER_PAIR + WING_SIDE_EAVES)
  })

  it('keeps the ends at the north rake corners of the wing and drops the backs that the house wall closes', () => {
    const joined = joinedEavesOf(project, WING_ID)

    expect(partsAt(joined, WING_NORTH_RAKE_CORNER_Y_MM)).toEqual(
      expectedParts(WING_NORTH_RAKE_CORNER_PARTS),
    )
    expect(partsAt(joined, HOUSE_NORTH_WALL_Y_MM)).toEqual([])
    expect(joined.eaveEnds).toHaveLength(EAVES_PER_RAKE_CORNER_PAIR)
  })
})

describe('joinedRoofEaves eave ends of two roofs one above the other', () => {
  it('keeps every end and return of the upper roof when the same roof stands a floor below', () => {
    const project = {
      floors: [
        sampleFloor('ground', 0, { roofs: [{ ...crossGableRoof(), id: 'roof-below' }] }),
        sampleFloor('upper', UPPER_FLOOR_ELEVATION_MM, { roofs: [crossGableRoof()] }),
      ],
    }

    const joined = joinedEavesOf(project, GABLE_ID)

    expect(joined.eaveEnds).toHaveLength(2 * EAVES_PER_RAKE_CORNER_PAIR)
    expect(joined.eaveEnds).toEqual(eavesAlone(project, GABLE_ID).eaveEnds)
  })
})

/** The two-story sample, house and wings together, turned about the origin. */
function turnedTwoStory(degrees: number): ReturnType<typeof twoStory> {
  return {
    floors: twoStory().floors.map((floor) => ({
      ...floor,
      roofs: (floor.roofs ?? []).map((roof) => turned(roof, degrees)),
    })),
  }
}

const endsOfParts = (parts: Parts): ExpectedEnd[] =>
  parts.map(([name, corners]) => {
    const [edgeId, kind] = name.split('-') as [string, RoofEaveEnd['kind']]
    return {
      edgeId,
      kind,
      corners: corners.map(([x, y, height]) => ({ x: x!, y: y!, height: height! })),
    }
  })

describe('joinedRoofEaves eave ends of a wing under the main roof of a turned building', () => {
  it.each([1, 5, 17])(
    'keeps only the ends at the north rake corners of the wing when turned by %i degrees',
    (degrees) => {
      const joined = joinedEavesOf(turnedTwoStory(degrees), WING_ID)

      expectEaveEnds(
        turnedBack(joined.eaveEnds, degrees),
        endsOfParts(WING_NORTH_RAKE_CORNER_PARTS),
      )
    },
  )
})
