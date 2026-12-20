import { describe, expect, it } from 'vitest'
import type { Roof } from '../model/roof'
import { roofFormOf } from './roof-form'
import { sidesAgainstWalls, withSidesAgainstWalls } from './sides-against-walls'
import {
  CEILING_HEIGHT_MM,
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
  UPPER_WALL_TOP_MM,
  at,
  blockWalls,
  groundFloor,
  projectOf,
  ringOfWalls,
  roofOver,
  storedClockwise,
  turnedBy,
  twoStoryBlock,
  upperFloor,
} from './sides-against-walls-test-support'

// The canted bay of a block 0..8000 by 0..6000: back left, front left, front right, back right.
// Edge N starts at corner N, so the back side, from (2800,0) to (400,0), is edge-3.
function bayCorners(backY = 0) {
  return [at(400, backY), at(1000, -600), at(2200, -600), at(2800, backY)]
}
const BAY_BACK = 'edge-3'
// A wing east of the block; its west side, from (8000,4000) to (8000,0), is edge-3.
const WING = [at(8000, 0), at(12000, 0), at(12000, 4000), at(8000, 4000)]
const WING_WEST = 'edge-3'
const WHOLE_BLOCK = [at(0, 0), at(8000, 0), at(8000, 6000), at(0, 6000)]
const TURN_RADIANS = Math.PI / 6
// A small roof in a court ringed by upper walls: every side runs along a taller wall.
const COURT_SIDES = ['edge-0', 'edge-1', 'edge-2', 'edge-3']
const courtRing = ringOfWalls('court', [
  at(-100, -100),
  at(4100, -100),
  at(4100, 3100),
  at(-100, 3100),
])
const courtProject = projectOf(groundFloor(), upperFloor(courtRing))
const court = roofOver([at(0, 0), at(4000, 0), at(4000, 3000), at(0, 3000)])

function withEdgeKinds(roof: Roof, abuttingIds: readonly string[]): Roof {
  return {
    ...roof,
    outline: roof.outline.map((edge) =>
      abuttingIds.includes(edge.id) ? { ...edge, kind: 'abutting' } : edge,
    ),
  }
}

describe('the sides of a roof that run along a wall rising above the roof', () => {
  it('finds only the back side of a bay roof against the upper story front wall', () => {
    const roof = roofOver(bayCorners())

    expect(sidesAgainstWalls(twoStoryBlock(), GROUND_FLOOR_ID, roof)).toEqual([BAY_BACK])
  })

  it('finds nothing for the same bay on a one-story block, whose wall top equals the plate line', () => {
    const project = projectOf(groundFloor(blockWalls('ground')))

    expect(sidesAgainstWalls(project, GROUND_FLOOR_ID, roofOver(bayCorners()))).toEqual([])
  })

  it('finds the back side of the one-story bay once the plate is lowered below the wall top', () => {
    const project = projectOf(groundFloor(blockWalls('ground')))
    const roof = { ...roofOver(bayCorners()), plateHeight: 2000 }

    expect(sidesAgainstWalls(project, GROUND_FLOOR_ID, roof)).toEqual([BAY_BACK])
  })

  it('finds nothing against a wall exactly as high as the plate line and the side against one a millimeter lower', () => {
    const project = twoStoryBlock()
    const level = { ...roofOver(bayCorners()), plateHeight: UPPER_WALL_TOP_MM }
    const lower = { ...level, plateHeight: UPPER_WALL_TOP_MM - 1 }

    expect(sidesAgainstWalls(project, GROUND_FLOOR_ID, level)).toEqual([])
    expect(sidesAgainstWalls(project, GROUND_FLOOR_ID, lower)).toEqual([BAY_BACK])
  })

  it('finds nothing for a roof over the whole block, where the walls stand over the outline', () => {
    expect(sidesAgainstWalls(twoStoryBlock(), GROUND_FLOOR_ID, roofOver(WHOLE_BLOCK))).toEqual([])
  })

  it('never counts a wall of a floor below the host floor, however tall', () => {
    const tallHall = groundFloor(blockWalls('ground'), UPPER_WALL_TOP_MM * 2)
    const project = projectOf(tallHall, upperFloor())
    const roof = { ...roofOver(bayCorners()), plateHeight: CEILING_HEIGHT_MM }

    expect(sidesAgainstWalls(project, UPPER_FLOOR_ID, roof)).toEqual([])
    expect(sidesAgainstWalls(project, GROUND_FLOOR_ID, roof)).toEqual([BAY_BACK])
  })
})

describe('a wing roof beside the block', () => {
  it('finds the west side, along the upper story east wall', () => {
    expect(sidesAgainstWalls(twoStoryBlock(), GROUND_FLOOR_ID, roofOver(WING))).toEqual([WING_WEST])
  })

  it('finds nothing when the side runs past the end of the wall', () => {
    const longWing = roofOver([at(8000, 0), at(12000, 0), at(12000, 7000), at(8000, 7000)])

    expect(sidesAgainstWalls(twoStoryBlock(), GROUND_FLOOR_ID, longWing)).toEqual([])
  })
})

describe('a side along several walls', () => {
  const SPLIT = [
    [100, 3000],
    [3000, 5900],
  ] as const

  it('counts two upper walls in line, end to end, from corner to corner', () => {
    const project = projectOf(
      groundFloor(blockWalls('ground')),
      upperFloor(blockWalls('upper', SPLIT)),
    )

    expect(sidesAgainstWalls(project, GROUND_FLOOR_ID, roofOver(WING))).toEqual([WING_WEST])
  })

  it('finds nothing when the two walls in line leave a gap along the side', () => {
    const gap = [
      [100, 2000],
      [2500, 5900],
    ] as const
    const project = projectOf(groundFloor(), upperFloor(blockWalls('upper', gap)))

    expect(sidesAgainstWalls(project, GROUND_FLOOR_ID, roofOver(WING))).toEqual([])
  })

  it.each([
    ['before the gap', 0, 1800],
    ['past the gap', 2600, 5800],
  ])('finds a side that one wall covers whole %s in the line', (_description, south, north) => {
    const gap = [
      [100, 2000],
      [2500, 5900],
    ] as const
    const project = projectOf(groundFloor(), upperFloor(blockWalls('upper', gap)))
    const shortWing = [at(8000, south), at(12000, south), at(12000, north), at(8000, north)]

    expect(sidesAgainstWalls(project, GROUND_FLOOR_ID, roofOver(shortWing))).toEqual([WING_WEST])
  })

  it('finds nothing when one wall in line rises above the roof and the other does not', () => {
    const project = projectOf(
      groundFloor(blockWalls('ground')),
      upperFloor(blockWalls('upper', [[100, 3000]])),
    )

    expect(sidesAgainstWalls(project, GROUND_FLOOR_ID, roofOver(WING))).toEqual([])
  })
})

describe('how far a side may lie from the wall face', () => {
  it.each([
    ['on the face', 0],
    ['0.999 mm inside the face', 0.999],
    ['1 mm inside the face', 1],
    ['1 mm outside the face', -1],
  ])('finds the back side %s', (_description, backY) => {
    const roof = roofOver(bayCorners(backY))

    expect(sidesAgainstWalls(twoStoryBlock(), GROUND_FLOOR_ID, roof)).toEqual([BAY_BACK])
  })

  it.each([
    ['1.001 mm inside the face', 1.001],
    ['2 mm inside the face', 2],
    ['2 mm outside the face', -2],
  ])('finds nothing when the back side lies %s', (_description, backY) => {
    const roof = roofOver(bayCorners(backY))

    expect(sidesAgainstWalls(twoStoryBlock(), GROUND_FLOOR_ID, roof)).toEqual([])
  })
})

describe('the order and winding of the outline', () => {
  it('lists every side, in outline order, for a small roof in a court ringed by upper walls', () => {
    expect(sidesAgainstWalls(courtProject, GROUND_FLOOR_ID, court)).toEqual(COURT_SIDES)
  })

  it('finds the same side of the bay when the outline is stored clockwise', () => {
    const roof = storedClockwise(roofOver(bayCorners()))

    expect(sidesAgainstWalls(twoStoryBlock(), GROUND_FLOOR_ID, roof)).toEqual([BAY_BACK])
  })

  it('finds the same four sides of the court when the outline is stored clockwise', () => {
    const roof = storedClockwise(court)

    const sides = sidesAgainstWalls(courtProject, GROUND_FLOOR_ID, roof)

    expect([...sides].sort()).toEqual(COURT_SIDES)
  })
})

describe('a building turned 30 degrees', () => {
  it('finds the back side of the bay along the turned front wall', () => {
    const turned = turnedBy(twoStoryBlock(), roofOver(bayCorners()), TURN_RADIANS)

    expect(sidesAgainstWalls(turned.project, GROUND_FLOOR_ID, turned.roof)).toEqual([BAY_BACK])
  })

  it('finds the west side of the wing along the turned east wall', () => {
    const turned = turnedBy(twoStoryBlock(), roofOver(WING), TURN_RADIANS)

    expect(sidesAgainstWalls(turned.project, GROUND_FLOOR_ID, turned.roof)).toEqual([WING_WEST])
  })
})

describe('setting the sides along a taller wall against it', () => {
  it('sets the back side of a bay roof abutting, leaves its other sides eaves, and reads as a hip', () => {
    const roof = roofOver(bayCorners())

    const result = withSidesAgainstWalls(twoStoryBlock(), GROUND_FLOOR_ID, roof)

    expect(result).toEqual(withEdgeKinds(roof, [BAY_BACK]))
    expect(roofFormOf(result.outline)).toBe('hip')
  })

  it('sets the west side of a wing roof abutting and leaves the other three eaves', () => {
    const roof = roofOver(WING)

    const result = withSidesAgainstWalls(twoStoryBlock(), GROUND_FLOOR_ID, roof)

    expect(result).toEqual(withEdgeKinds(roof, [WING_WEST]))
  })

  it('leaves the roof it was given unchanged', () => {
    const roof = roofOver(bayCorners())

    withSidesAgainstWalls(twoStoryBlock(), GROUND_FLOOR_ID, roof)

    expect(roof).toEqual(roofOver(bayCorners()))
  })

  it('gives the roof back as it was when no side runs along a taller wall', () => {
    const project = projectOf(groundFloor(blockWalls('ground')))
    const roof = roofOver(bayCorners())

    expect(withSidesAgainstWalls(project, GROUND_FLOOR_ID, roof)).toEqual(roof)
  })

  it('leaves every side an eave when every side runs along a taller wall, since a roof needs one eave', () => {
    const result = withSidesAgainstWalls(courtProject, GROUND_FLOOR_ID, court)

    expect(result).toEqual(court)
    expect(result.outline.map((edge) => edge.kind)).toEqual(['eave', 'eave', 'eave', 'eave'])
  })
})
