import { describe, expect, it } from 'vitest'

import type { Point, Wall } from '../model/types'
import { type Arm, armWalls, towards } from './mixed-junction-test-support'
import { at, wallOf } from './partition-end-test-support'
import {
  areaClearOf,
  bodyOf,
  type ClearSpan,
  coveredAreaOf,
  uncoveredArea,
} from './wall-cover-test-support'
import { solidOf } from './wall-cut-test-support'

const DOOR_MM = 813
const THICK = 450
const RUN_MM = 3000
/** Half a square millimeter, far below one pixel of any plan. */
const AREA_DIGITS = 0
/** The fill of each junction here ends nearer to it than this, and a distant door starts farther. */
const JUNCTION_REACH_MM = 1000

const thickArms = (...headings: readonly number[]): Arm[] =>
  headings.map((heading) => [THICK, heading])

/** A door on a wall, `from` its start, which is the junction for the arms. */
function door(wall: Wall, from: number, width = DOOR_MM): ClearSpan {
  return { wall, from, to: from + width }
}

/** The area of the doors that the rings cover, less what lies in the body of another wall. */
function inTheWay(
  walls: readonly Wall[],
  doors: readonly ClearSpan[],
  solid: readonly Point[][],
): number {
  return doors.reduce((total, { wall, ...span }) => {
    const opening = bodyOf(wall, span)
    const others = walls.filter((other) => other !== wall).map((other) => bodyOf(other))
    return total + areaClearOf(opening, others) - areaClearOf(opening, [...others, ...solid])
  }, 0)
}

interface SharpJunction {
  readonly junction: string
  readonly headings: readonly number[]
  /** The wall that holds the door, which ends at the junction. */
  readonly arm: number
  readonly froms: readonly number[]
}

const T_HEADINGS = [180, 90, 0]
const THROUGH_ARMS = [0, 2]

const SHARP_JUNCTIONS: readonly SharpJunction[] = [
  { junction: 'at 0, 45, and 90', headings: [0, 45, 90], arm: 1, froms: [160, 240, 320, 500] },
  { junction: 'at 0, 30, and 60', headings: [0, 30, 60], arm: 1, froms: [160, 240, 320, 500] },
  { junction: 'at 0, 70, and 105', headings: [0, 70, 105], arm: 1, froms: [160] },
  { junction: 'at 0, 120, and 240', headings: [0, 120, 240], arm: 0, froms: [0] },
  { junction: 'of a T, on its stem', headings: T_HEADINGS, arm: 1, froms: [100, 160] },
]

/** The two ways to draw a wall that ends at the junction, and where its door then starts. */
const WAYS_TO_DRAW = [
  { drawn: 'away from it', draw: (wall: Wall): Wall => wall, startOf: (from: number) => from },
  {
    drawn: 'toward it',
    draw: (wall: Wall): Wall => ({ ...wall, start: wall.end, end: wall.start }),
    startOf: (from: number, length = RUN_MM, width = DOOR_MM) => length - from - width,
  },
]

describe.each(
  SHARP_JUNCTIONS.flatMap((shape) => WAYS_TO_DRAW.map((way) => ({ ...shape, ...way }))),
)('a door on a wall that ends at a junction of thick walls $junction, drawn $drawn', (shape) => {
  const walls = armWalls(thickArms(...shape.headings)).map(shape.draw)
  const others = walls.filter((_, arm) => arm !== shape.arm)

  it.each(shape.froms)('is open from %s mm on', (from) => {
    const opening = door(walls[shape.arm]!, shape.startOf(from))

    const solid = solidOf(walls, [opening])

    expect(inTheWay(walls, [opening], solid)).toBeCloseTo(0, AREA_DIGITS)
  })

  it.each(shape.froms)('leaves the other two walls whole from %s mm on', (from) => {
    const solid = solidOf(walls, [door(walls[shape.arm]!, shape.startOf(from))])

    expect(uncoveredArea(others, solid)).toBeCloseTo(0, AREA_DIGITS)
  })
})

describe('a door beside the junction of a T of thick walls', () => {
  const walls = armWalls(thickArms(...T_HEADINGS))

  it.each(THROUGH_ARMS)('is clear over the full depth of arm %s from the junction on', (arm) => {
    const opening = door(walls[arm]!, 0)

    const solid = solidOf(walls, [opening])

    expect(coveredAreaOf(opening, solid)).toBeCloseTo(0, AREA_DIGITS)
  })
})

describe.each([
  [114, 600],
  [THICK, THICK],
])('a door on the through wall of a T of a %s mm stem on a %s mm wall', (stem, thickness) => {
  const through = wallOf('through', [at(-RUN_MM, 0), at(RUN_MM, 0)], thickness)
  const walls = [through, wallOf('stem', [at(0, -RUN_MM), at(0, 0)], stem)]

  it.each([
    ['from the junction on', RUN_MM],
    ['across the junction', RUN_MM - DOOR_MM / 2],
  ])('is clear over the full depth %s, the stem or not', (_name, from) => {
    const opening = door(walls[0]!, from)

    const solid = solidOf(walls, [opening])

    expect(coveredAreaOf(opening, solid)).toBeCloseTo(0, AREA_DIGITS)
  })
})

describe('doors at a sharp junction of thick walls', () => {
  const walls = armWalls(thickArms(0, 45, 90))

  it('are both open on two walls that end there', () => {
    const doors = [door(walls[0]!, 160), door(walls[1]!, 160)]

    const solid = solidOf(walls, doors)

    expect(inTheWay(walls, doors, solid)).toBeCloseTo(0, AREA_DIGITS)
  })

  it('leave a door of 200 mm open that lies wholly inside the fill of the junction', () => {
    const opening = door(walls[1]!, 300, 200)

    const solid = solidOf(walls, [opening])

    expect(inTheWay(walls, [opening], solid)).toBeCloseTo(0, AREA_DIGITS)
  })
})

describe.each(WAYS_TO_DRAW)(
  'a door on a thick wall that thinner walls end on, drawn $drawn',
  (way) => {
    it.each([
      [100, 45, 20],
      [100, 70, 35],
      [0, 40, 60],
      [100, 40, 60],
    ])('is open from %s mm on beside partitions at %s and %s degrees', (from, first, second) => {
      const walls = armWalls([
        [THICK, 0],
        [114, first],
        [114, second],
      ]).map(way.draw)
      const opening = door(walls[0]!, way.startOf(from))

      const solid = solidOf(walls, [opening])

      expect(coveredAreaOf(opening, solid)).toBeCloseTo(0, AREA_DIGITS)
    })
  },
)

/** The two partitions of each pair end on the face of the thick wall and overlap there. */
const OVERLAPPING_PARTITIONS = [
  { thickness: 200, first: 30, second: 50 },
  { thickness: 114, first: 40, second: 60 },
]
const PARTITION_ARMS = [1, 2]
const DOORS_ON_A_PARTITION = PARTITION_ARMS.flatMap((arm) =>
  [0, 100].map((from) => ({ arm, from })),
)

describe.each(
  OVERLAPPING_PARTITIONS.flatMap((pair) => WAYS_TO_DRAW.map((way) => ({ ...pair, ...way }))),
)(
  'a door on one of two $thickness mm partitions at $first and $second degrees, drawn $drawn',
  ({ thickness, first, second, draw, startOf }) => {
    const walls = armWalls([
      [THICK, 0],
      [thickness, first],
      [thickness, second],
    ]).map(draw)

    // A corner of each partition lies behind the square end of the thick wall, door or not.
    it.each(DOORS_ON_A_PARTITION)(
      'covers as much of the other walls with the door on arm $arm from $from mm on',
      ({ arm, from }) => {
        const others = walls.filter((_, index) => index !== arm)

        const solid = solidOf(walls, [door(walls[arm]!, startOf(from))])

        const bareWithoutIt = uncoveredArea(others, solidOf(walls))
        expect(uncoveredArea(others, solid)).toBeCloseTo(bareWithoutIt, AREA_DIGITS)
      },
    )
  },
)

const SHORT_MM = 650
const SHORT_THICKNESS = 300

/** A wall that leaves one end of the short wall, `x` mm along it. */
type Neighbor = readonly [x: number, thickness: number, degrees: number]

interface CrossedMiters {
  readonly neighbors: readonly Neighbor[]
  readonly from: number
  readonly width: number
}

const CROSSED_MITERS: readonly CrossedMiters[] = [
  {
    neighbors: [
      [0, 114, 75],
      [0, THICK, 315],
      [SHORT_MM, THICK, 210],
    ],
    from: 50,
    width: 600,
  },
  {
    neighbors: [
      [0, 114, 150],
      [0, THICK, 45],
      [SHORT_MM, THICK, 150],
    ],
    from: 0,
    width: 500,
  },
]

const neighborWall = ([x, thickness, degrees]: Neighbor, index: number): Wall => {
  const reach = towards(degrees, RUN_MM)
  return wallOf(`neighbor-${index}`, [at(x, 0), at(x + reach.x, reach.y)], thickness)
}

describe.each(CROSSED_MITERS.flatMap((shape) => WAYS_TO_DRAW.map((way) => ({ ...shape, ...way }))))(
  'a door measured from one junction of a short wall whose mitered ends cross, drawn $drawn',
  ({ neighbors, from, width, draw, startOf }) => {
    const short = draw(wallOf('short', [at(0, 0), at(SHORT_MM, 0)], SHORT_THICKNESS))
    const others = neighbors.map(neighborWall)
    const walls = [short, ...others]

    it(`covers as much of the other walls with a door of ${width} mm from ${from} mm on`, () => {
      const opening = door(short, startOf(from, SHORT_MM, width), width)

      const solid = solidOf(walls, [opening])

      const bareWithoutIt = uncoveredArea(others, solidOf(walls))
      expect(uncoveredArea(others, solid)).toBeCloseTo(bareWithoutIt, AREA_DIGITS)
    })
  },
)

describe('a door on one of three thick walls that a partition ends on', () => {
  /** The other thick walls reach into the doorway, so some of it is covered in any case. */
  function coveredAreaOfDoorBeside(arms: readonly Arm[]): number {
    const walls = armWalls(arms)
    const opening = door(walls[0]!, 100)
    return coveredAreaOf(opening, solidOf(walls, [opening]))
  }

  it('is covered no more than without the partition', () => {
    const thick = thickArms(0, 120, 240)

    const covered = coveredAreaOfDoorBeside([...thick, [114, 30]])

    expect(covered).toBeCloseTo(coveredAreaOfDoorBeside(thick), AREA_DIGITS)
  })
})

describe('the fill of a junction that no door comes near', () => {
  const nearRings = (rings: readonly Point[][]): Point[][] =>
    rings.filter((ring) => ring.every(({ x, y }) => Math.hypot(x, y) < JUNCTION_REACH_MM))

  it('is the same as without doors', () => {
    const walls = armWalls(thickArms(0, 45, 90))
    const doors = walls.map((wall) => door(wall, JUNCTION_REACH_MM + 500))

    const near = nearRings(solidOf(walls, doors))

    expect(near).not.toHaveLength(0)
    expect(near).toEqual(nearRings(solidOf(walls)))
  })
})
