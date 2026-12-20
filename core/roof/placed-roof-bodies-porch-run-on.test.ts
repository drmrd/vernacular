import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import {
  entryBayPorch,
  threeSidedPorch,
  wrapAroundPorch,
} from '../porch/porch-inside-corner-samples-test-support'
import { mainRoof, oneStory, roofOfCorners } from './joined-roof-samples-test-support'
import { placedRoofBodies } from './placed-roof-bodies'
import {
  abuttingSidesOf,
  baseBodiesOf,
  cornersOf,
  porchBodiesOf,
  rectangle,
  runOnCornersOf,
  runOnOf,
  runOnsOf,
  withoutPlateHeight,
} from './porch-run-on-test-support'
import { roofSurfaceHeightAt } from './roof-surface-height'
import { GABLE_KINDS, sampleRoof } from './roof-samples-test-support'

/** The wrap-around porch with its west arm cut off at the given length along the west wall. */
function withWestArmOf(length: number, porch: Porch): Porch {
  return {
    ...porch,
    outline: porch.outline.map((edge) =>
      edge.id === 'north-end' || edge.id === 'west'
        ? { ...edge, start: { x: edge.start.x, y: length } }
        : edge,
    ),
  }
}

/** The outline of the porch started at its edge number `first`, so that it begins at another corner. */
function startingAtEdge(porch: Porch, first: number): Porch {
  return {
    ...porch,
    outline: [...porch.outline.slice(first), ...porch.outline.slice(0, first)],
  }
}

/**
 * The house of the samples has its plate at 2700, a pitch of 0.5, and its walls on x = 0, y = 0,
 * x = 10000, and y = 6000. The wrap-around porch has a plate of 2400, a pitch of 0.25, and arms 2000
 * deep, so its slope reaches 2400 + 0.25 * 2000 = 2900 at the wall, 200 above the plate of the house.
 * Past the wall the house slope rises 0.5 for each mm and the porch slope 0.25, so the porch slope
 * meets the house slope after 200 / (0.5 - 0.25) = 800 mm. Without a plate height the porch plate is
 * the wall height of 2700, the slope reaches 3200 at the wall, and the meeting is 500 / 0.25 = 2000 mm out.
 */
describe('the run-on bodies of a wrap-around porch above the eave of a hip house', () => {
  const porch = wrapAroundPorch()
  const building = oneStory([mainRoof()], [porch])

  it('places a run-on body after the base bodies for each base body, with the abutting side 800 past the wall', () => {
    const placed = placedRoofBodies(building)

    const [house, firstBase, secondBase, firstRunOn, secondRunOn] = placed
    expect(placed.map(({ order }) => order)).toStrictEqual([0, 1, 2, 3, 4])
    expect(house?.body.roof.id).toBe(mainRoof().id)
    expect([firstBase, secondBase].map((base) => runOnOf(base!))).toStrictEqual([
      undefined,
      undefined,
    ])
    expect(runOnOf(firstRunOn!)).toStrictEqual(firstBase!.body.roof)
    expect(runOnOf(secondRunOn!)).toStrictEqual(secondBase!.body.roof)
    expect(cornersOf(firstRunOn!.body.roof)).toStrictEqual(
      rectangle({ west: -2000, south: -2000, east: 10000, north: 800 }),
    )
    expect(cornersOf(secondRunOn!.body.roof)).toStrictEqual(
      rectangle({ west: -2000, south: -2000, east: 800, north: 6000 }),
    )
  })

  it('keeps the edge ids, edge kinds, pitch, and plate of the base body and has no overhang', () => {
    const bases = baseBodiesOf(building, porch)

    const runOns = runOnsOf(building, porch)

    expect(runOns).toHaveLength(2)
    runOns.forEach(({ body, source }, index) => {
      const base = bases[index]!.body.roof
      expect(source).toBe(porch)
      expect(body.roof.id).toBe(base.id)
      expect(body.roof.outline.map(({ id, kind }) => [id, kind])).toStrictEqual(
        base.outline.map(({ id, kind }) => [id, kind]),
      )
      expect([body.roof.pitch, body.roof.plateHeight]).toStrictEqual([base.pitch, base.plateHeight])
      expect([body.roof.overhang, body.roof.rakeOverhang]).toStrictEqual([0, 0])
    })
  })

  it('moves only the abutting sides, onto the lines 800 mm in from the walls', () => {
    const [south, west] = runOnsOf(building, porch).map(({ body }) =>
      abuttingSidesOf(body.roof).flat(),
    )

    expect(south?.map(({ y }) => y)).toStrictEqual([800, 800])
    expect(west?.map(({ x }) => x)).toStrictEqual([800, 800])
  })

  it('places the same run-on bodies whichever corner the outline starts at', () => {
    const expected = [
      rectangle({ west: -2000, south: -2000, east: 10000, north: 800 }),
      rectangle({ west: -2000, south: -2000, east: 800, north: 6000 }),
    ]

    const starts = porch.outline.map((_edge, first) => {
      const started = startingAtEdge(porch, first)
      return runOnCornersOf(oneStory([mainRoof()], [started]), started)
    })

    expect(starts.map((corners) => corners.length)).toStrictEqual(porch.outline.map(() => 2))
    for (const corners of starts) {
      expect([...corners].sort()).toStrictEqual([...expected].sort())
    }
  })

  it.each([
    ['over the hip of the house, where the porch slope is higher', { x: 400, y: 400 }, 3000],
    [
      'over the south slope of the house, where the porch slope is higher',
      { x: 5000, y: 400 },
      3000,
    ],
  ])('has the height of the porch slope %s', (_where, point, height) => {
    expect(roofSurfaceHeightAt(building, point)).toBeCloseTo(height, 6)
  })
})

describe('the run-on bodies of a wrap-around porch whose plate is the wall height', () => {
  const porch = withoutPlateHeight(wrapAroundPorch())
  const building = oneStory([mainRoof()], [porch])

  it('moves the abutting sides 2000 mm past the walls', () => {
    expect(runOnCornersOf(building, porch)).toStrictEqual([
      rectangle({ west: -2000, south: -2000, east: 10000, north: 2000 }),
      rectangle({ west: -2000, south: -2000, east: 2000, north: 6000 }),
    ])
  })

  it.each([
    ['at the meeting of the slopes', { x: 5000, y: 2000 }, 3700],
    ['in from the porch eave, over the house', { x: 5000, y: 1000 }, 3450],
  ])('has the height of the porch slope %s', (_where, point, height) => {
    expect(roofSurfaceHeightAt(building, point)).toBeCloseTo(height, 6)
  })
})

/**
 * An arm needs a stretch of wall of its depth plus the reach on each side: 2000 + 2 * 800 = 3600 mm
 * with a plate of 2400, and 2000 + 2 * 2000 = 6000 mm when the plate is the wall height. A shorter
 * arm keeps today's roof, so the whole porch has no run-on, both arms included.
 */
describe('the run-on bodies of a wrap-around porch whose west arm is short', () => {
  it.each([
    { name: 'plate 2400, an arm of 3500', plateHeight: 2400, length: 3500, runOns: 0 },
    { name: 'plate 2400, an arm of 3600', plateHeight: 2400, length: 3600, runOns: 2 },
    {
      name: 'plate at wall height, an arm of 5900',
      plateHeight: undefined,
      length: 5900,
      runOns: 0,
    },
    {
      name: 'plate at wall height, an arm of 6000',
      plateHeight: undefined,
      length: 6000,
      runOns: 2,
    },
  ])('places the run-ons the arm has room for with $name', ({ plateHeight, length, runOns }) => {
    const whole = wrapAroundPorch()
    const porch = withWestArmOf(
      length,
      plateHeight === undefined ? withoutPlateHeight(whole) : whole,
    )

    const placed = porchBodiesOf(oneStory([mainRoof()], [porch]), porch)

    expect(placed).toHaveLength(2 + runOns)
    expect(placed.filter((body) => runOnOf(body) !== undefined)).toHaveLength(runOns)
    for (const { body } of placed.slice(0, 2)) {
      const walls = abuttingSidesOf(body.roof).flat()
      expect(walls.every(({ x, y }) => x === 0 || y === 0)).toBe(true)
    }
  })
})

describe('the run-on bodies of a porch around three sides', () => {
  it('places three base bodies and three run-ons, the east one 800 in from the east wall', () => {
    const porch = threeSidedPorch()
    const building = oneStory([mainRoof()], [porch])

    expect(baseBodiesOf(building, porch)).toHaveLength(3)
    const runOns = runOnsOf(building, porch)
    expect(runOns).toHaveLength(3)
    const lines = runOns.flatMap(({ body }) => abuttingSidesOf(body.roof).flat())
    expect(lines.filter(({ x }) => x === 9200)).toHaveLength(2)
    expect(lines.filter(({ x }) => x === 800)).toHaveLength(2)
    expect(lines.filter(({ y }) => y === 800)).toHaveLength(2)
  })
})

/**
 * The entry bay is 2000 wide, so its ridge stands at 2400 + 0.25 * 1000 = 2650, below the house
 * plate of 2700, and only the front body runs on, 800 mm. With the plate at the wall height the
 * ridge of the bay stands at 2700 + 250 = 2950, and 2950 = 2700 + 0.5 * 500 meets the house slope
 * 500 mm from the wall. The front, 2000 deep, reaches 2000 mm as above. The run-on of the front
 * body at a plate of 2400 is in the test of the bodies of a porch with inside corners.
 */
describe('the run-on bodies of a porch with an entry bay', () => {
  it('places a run-on for the bay too when the plate is the wall height', () => {
    const porch = withoutPlateHeight(entryBayPorch())
    const building = oneStory([mainRoof()], [porch])

    const reaches = runOnsOf(building, porch).flatMap(({ body }) =>
      abuttingSidesOf(body.roof)
        .flat()
        .map(({ y }) => y),
    )

    expect(reaches.sort((first, second) => first - second)).toStrictEqual([500, 500, 2000, 2000])
  })
})

describe('the run-on bodies of a wrap-around porch beside a house with a gable roof', () => {
  it('places a run-on for the south body only, which stands on the eave side', () => {
    const house = sampleRoof(GABLE_KINDS)
    const porch = wrapAroundPorch()

    const runOns = runOnCornersOf(oneStory([house], [porch]), porch)

    expect(runOns).toStrictEqual([
      rectangle({ west: -2000, south: -2000, east: 10000, north: 800 }),
    ])
  })
})

/**
 * Two gable roofs without overhang, the first from x = 0 to 4400 and the second from x = 4400 + gap
 * to 10000, stand along the wall. Both are at 2700 + 0.5 * 800 = 3100 on y = 800, as high as the
 * 2400 + 0.25 * 2800 = 3100 of the porch slope there, so the far side of the run-on of the south arm,
 * which spans x = 800 to 7200 on y = 800, is on a roof wherever the house is. A check at five points
 * of it, x = 800, 2400, 4000, 5600, and 7200, does not see a gap of 300 mm between 4000 and 5600.
 */
describe('the run-on body of a porch whose far side lies over two house roofs', () => {
  function gableHouseRoof(id: string, west: number, east: number): Roof {
    return roofOfCorners(
      id,
      [
        { point: { x: west, y: 0 }, kind: 'eave' },
        { point: { x: east, y: 0 }, kind: 'gable' },
        { point: { x: east, y: 6000 }, kind: 'eave' },
        { point: { x: west, y: 6000 }, kind: 'gable' },
      ],
      0,
    )
  }

  function runOnsBesideRoofsWithGap(gap: number): number {
    const porch = wrapAroundPorch()
    const roofs = [
      gableHouseRoof('house-west', 0, 4400),
      gableHouseRoof('house-east', 4400 + gap, 10000),
    ]
    return runOnsOf(oneStory(roofs, [porch]), porch).length
  }

  it('is kept when the two roofs touch', () => {
    expect(runOnsBesideRoofsWithGap(0)).toBe(1)
  })

  it('is dropped when a gap of 300 mm lies between the roofs, between two of five sample points', () => {
    expect(runOnsBesideRoofsWithGap(300)).toBe(0)
  })
})
