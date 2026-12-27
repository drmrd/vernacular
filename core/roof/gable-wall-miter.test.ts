import { describe, expect, it } from 'vitest'
import { dot } from '../geometry/vector'
import { createWall } from '../model/factories'
import type { Point } from '../model/types'
import { wallNetworkFor } from '../topology/wall-network-memo'
import { gableWallMiter, type StandingGableWall } from './gable-wall-miter'

const SIDE_MM = 6000
const SHORT_MM = 300
const CORNER: Point = { x: SIDE_MM, y: SIDE_MM }

/** A 200 mm gable wall centered on its edge, drawn from `startMm` along it to its end. */
function standing(
  edgeId: string,
  [from, to]: [Point, Point],
  { startMm = 0, bottom = 2700, top = 5700, thickness = 200, centerOffset = 0 } = {},
): StandingGableWall {
  const heights = { topAtFrom: top, topAtTo: top, bottomAtFrom: bottom, bottomAtTo: bottom }
  const pieces = [{ fromMm: startMm, toMm: SIDE_MM, ...heights }]
  return {
    wall: { roofId: 'roof', edgeId, from, to, pieces },
    strip: { thickness, centerOffset },
  }
}

const east = (bottom?: number): StandingGableWall =>
  standing('east', [{ x: SIDE_MM, y: 0 }, CORNER], { bottom })

const north = (startMm?: number): StandingGableWall =>
  standing('north', [CORNER, { x: 0, y: SIDE_MM }], { startMm })

describe('the miter of a gable wall', () => {
  it('reaches the outer crossing where the two ends meet at the corner', () => {
    const walls = [east(), north()]

    expect(gableWallMiter(walls[0]!, 'to', walls)?.reachMm).toBe(6100)
  })

  it('is not cut where the other wall stops short of the corner', () => {
    const walls = [east(3700), north(SHORT_MM)]

    expect(gableWallMiter(walls[0]!, 'to', walls)).toBeUndefined()
    expect(gableWallMiter(walls[1]!, 'from', walls)).toBeUndefined()
  })
})

interface CornerShape {
  /** The interior angle of the corner. */
  degrees: number
  /** The thickness of the wall that arrives at the corner, then of the one that leaves it. */
  thickness?: [number, number]
  centerOffset?: number
}

/** Two walls that meet at a corner: one runs east to it, the other turns left there. */
function cornerOf({ degrees, thickness = [200, 200], centerOffset = 0 }: CornerShape) {
  const corner = { x: SIDE_MM, y: 0 }
  const turn = ((180 - degrees) * Math.PI) / 180
  const far = { x: corner.x + SIDE_MM * Math.cos(turn), y: SIDE_MM * Math.sin(turn) }
  const [first, second] = thickness
  return [
    standing('arriving', [{ x: 0, y: 0 }, corner], { thickness: first, centerOffset }),
    standing('leaving', [corner, far], { thickness: second, centerOffset }),
  ] as const
}

/** Whether each of the two walls is cut at the corner. */
function cutsOf(shape: CornerShape): boolean[] {
  const [arriving, leaving] = cornerOf(shape)
  const walls = [arriving, leaving]
  return [
    gableWallMiter(arriving, 'to', walls) !== undefined,
    gableWallMiter(leaving, 'from', walls) !== undefined,
  ]
}

// The walls below end square where their faces cross farther than four half thicknesses of the
// thicker wall from the crossing of the center lines: 400 mm for 200 mm walls. Where they turn by
// less than 45 degrees the thinner wall counts: 228 mm for one of 114 mm. A 114 mm wall ends on the
// face of a 200 mm one below 55 degrees, so the rows of a miter between them stay above that.
describe('the limit on the miter of a gable wall', () => {
  it.each<[string, CornerShape, boolean]>([
    ['30 degrees, crossing 386 mm out', { degrees: 30 }, true],
    ['28.5 degrees, crossing 406 mm out', { degrees: 28.5 }, false],
    ['30 degrees, walls inside the outline', { degrees: 30, centerOffset: 100 }, true],
    ['28.5 degrees, walls inside the outline', { degrees: 28.5, centerOffset: 100 }, false],
    [
      '60 degrees beside a 114 mm wall, crossing 159 mm out',
      { degrees: 60, thickness: [200, 114] },
      true,
    ],
    [
      '60 degrees after a 114 mm wall, crossing 159 mm out',
      { degrees: 60, thickness: [114, 200] },
      true,
    ],
    [
      '20 degrees beside a 114 mm wall, crossing 453 mm out',
      { degrees: 20, thickness: [200, 114] },
      false,
    ],
    [
      '165 degrees beside a 114 mm wall, crossing 183 mm out',
      { degrees: 165, thickness: [200, 114] },
      true,
    ],
    [
      '170 degrees beside a 114 mm wall, crossing 259 mm out',
      { degrees: 170, thickness: [200, 114] },
      false,
    ],
    [
      '170 degrees after a 114 mm wall, crossing 259 mm out',
      { degrees: 170, thickness: [114, 200] },
      false,
    ],
  ])('judges both walls alike at %s', (_case, shape, isCut) => {
    expect(cutsOf(shape)).toEqual([isCut, isCut])
  })

  // Each pair of thicknesses puts the two crossings exactly four times the counted one apart.
  it.each([
    {
      name: 'a sharp corner, by the thicker wall',
      far: { x: -1500, y: 4000 },
      thickness: [169.24094226698094, 180],
    },
    {
      name: 'a slight bend, by the thinner wall',
      far: { x: 10800, y: 3600 },
      thickness: [312.37900077244535, 100],
    },
  ])('miters both walls where the crossings lie exactly at the limit of $name', (figure) => {
    const corner = { x: SIDE_MM, y: 0 }
    const [first, second] = figure.thickness
    const walls = [
      standing('arriving', [{ x: 0, y: 0 }, corner], { thickness: first! }),
      standing('leaving', [corner, figure.far], { thickness: second! }),
    ]

    expect(gableWallMiter(walls[0]!, 'to', walls)).toBeDefined()
    expect(gableWallMiter(walls[1]!, 'from', walls)).toBeDefined()
  })

  it('does not depend on the tops that the elevations give at the corner', () => {
    const walls = [east(), standing('north', [CORNER, { x: 0, y: SIDE_MM }], { top: 4700 })]

    expect(gableWallMiter(walls[0]!, 'to', walls)?.reachMm).toBe(6100)
    expect(gableWallMiter(walls[1]!, 'from', walls)?.reachMm).toBe(-100)
  })
})

/** How far along its center line the wall below the arriving gable wall is drawn. */
function reachBelow(shape: CornerShape): number {
  const walls = cornerOf(shape).map(({ wall, strip }) =>
    createWall(wall.from, wall.to, { id: wall.edgeId, thickness: strip.thickness }),
  )
  const { edges, footprints } = wallNetworkFor(walls)
  const { aPlus, aMinus, bPlus, bMinus } =
    footprints[edges.findIndex(({ wallId }) => wallId === 'arriving')]!
  return Math.max(aPlus.x, aMinus.x, bPlus.x, bMinus.x)
}

const CORNER_SHAPES = [20, 25, 30, 35, 60, 90, 134, 136, 150, 165, 170].flatMap((degrees) =>
  [
    [200, 200],
    [200, 114],
    [114, 200],
    [610, 114],
    [114, 610],
  ].map(([first, second]) => ({ degrees, first: first!, second: second! })),
)

// Past the miter limit of a slight bend the thin plan wall ends on the line of the thick wall's end
// (ADR-0331, decision 4), so one of its corners lies past the corner point. The gable wall over it
// keeps its square end at that point.
const THIN_WALLS_ON_A_THICK_END = [
  { degrees: 136, first: 114, second: 610 },
  { degrees: 150, first: 114, second: 610 },
  { degrees: 165, first: 114, second: 610 },
  { degrees: 170, first: 114, second: 200 },
  { degrees: 170, first: 114, second: 610 },
]

const SHARED_END_SHAPES = CORNER_SHAPES.filter(
  (shape) =>
    !THIN_WALLS_ON_A_THICK_END.some(
      (thin) =>
        thin.degrees === shape.degrees &&
        thin.first === shape.first &&
        thin.second === shape.second,
    ),
)

describe('a gable wall over a plan wall that meets another one at a corner', () => {
  it.each(SHARED_END_SHAPES)(
    'ends where the plan wall ends, at $degrees degrees, $first mm to $second mm',
    ({ degrees, first, second }) => {
      const shape: CornerShape = { degrees, thickness: [first, second] }
      const walls = cornerOf(shape)

      const reach = gableWallMiter(walls[0], 'to', walls)?.reachMm ?? SIDE_MM

      expect(reach).toBeCloseTo(reachBelow(shape), 6)
    },
  )

  it.each(THIN_WALLS_ON_A_THICK_END)(
    'ends square at the corner point over a thin plan wall that ends on the line of a thick end, at $degrees degrees, $first mm to $second mm',
    ({ degrees, first, second }) => {
      const shape: CornerShape = { degrees, thickness: [first, second] }
      const walls = cornerOf(shape)
      const pastTheCornerPoint = (first / 2) * Math.tan(((180 - degrees) * Math.PI) / 180)

      const reach = gableWallMiter(walls[0], 'to', walls)?.reachMm ?? SIDE_MM

      expect(reach).toBeCloseTo(SIDE_MM, 6)
      expect(reachBelow(shape)).toBeCloseTo(SIDE_MM + pastTheCornerPoint, 6)
    },
  )
})

/** The two walls with the walls below them joined at the corner, where their center lines end. */
function overJoinedWalls(shape: CornerShape): StandingGableWall[] {
  return cornerOf(shape).map((each) => ({ ...each, endsBelow: [{ x: SIDE_MM, y: 0 }] }))
}

/** Whether the point of the plan lies on the side of the cut that the wall keeps. */
function keeps(cut: ReturnType<typeof gableWallMiter>, point: Point): boolean {
  return cut !== undefined && dot(point, cut.ownSide.normal) >= cut.ownSide.offset
}

// The square end of a 610 mm wall reaches past the far face of a 114 mm wall below 79 degrees. Its
// near face crosses the center line of the thin wall 610 mm from the corner at 30 degrees, and the
// two faces of the thin wall 511 and 709 mm from it.
describe('a gable wall at a sharp corner of a thick and a thin wall', () => {
  it('ends square where the walls below join, as the thick one of the two', () => {
    const walls = overJoinedWalls({ degrees: 30, thickness: [610, 114] })

    const cut = gableWallMiter(walls[0]!, 'to', walls)

    expect(cut?.reachMm).toBeCloseTo(SIDE_MM, 6)
    expect(keeps(cut, { x: 5990, y: 300 })).toBe(true)
    expect(keeps(cut, { x: 6010, y: 300 })).toBe(false)
  })

  it('stays at the corner of the outline as the thick one where no walls stand below', () => {
    const [arriving, leaving] = cornerOf({ degrees: 30, thickness: [610, 114] })
    const [thin, thick] = cornerOf({ degrees: 30, thickness: [114, 610] })

    expect(gableWallMiter(arriving, 'to', [arriving, leaving])).toBeUndefined()
    expect(gableWallMiter(thick, 'from', [thin, thick])).toBeUndefined()
  })

  it.each([30, 330])(
    'ends on the near face of the thick wall that leaves a corner of %s degrees',
    (degrees) => {
      const walls = cornerOf({ degrees, thickness: [114, 610] })

      const cut = gableWallMiter(walls[0], 'to', walls)

      expect(cut?.reachMm).toBeCloseTo(SIDE_MM - 511.273, 3)
      expect(keeps(cut, { x: SIDE_MM - 620, y: 0 })).toBe(true)
      expect(keeps(cut, { x: SIDE_MM - 600, y: 0 })).toBe(false)
    },
  )

  it('starts on the near face of the thick wall that arrives at the corner', () => {
    const walls = cornerOf({ degrees: 30, thickness: [610, 114] })
    const along = { x: -Math.cos(Math.PI / 6), y: Math.sin(Math.PI / 6) }
    const onCenterLine = (mm: number): Point => ({ x: SIDE_MM + mm * along.x, y: mm * along.y })

    const cut = gableWallMiter(walls[1], 'from', walls)

    expect(cut?.reachMm).toBeCloseTo(511.273, 3)
    expect(keeps(cut, onCenterLine(620))).toBe(true)
    expect(keeps(cut, onCenterLine(600))).toBe(false)
  })

  // The center lines then cross 1138 mm before the corner of the outline.
  it('ends on that face with both walls inside the outline', () => {
    const walls = cornerOf({ degrees: 30, thickness: [114, 610], centerOffset: 305 })

    const cut = gableWallMiter(walls[0], 'to', walls)

    expect(keeps(cut, { x: SIDE_MM - 1758, y: 305 })).toBe(true)
    expect(keeps(cut, { x: SIDE_MM - 1738, y: 305 })).toBe(false)
  })
})
