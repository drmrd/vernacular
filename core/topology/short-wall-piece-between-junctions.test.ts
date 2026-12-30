import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { chimneyPoseAgainstWall } from '../chimney/chimney-wall-snap'
import { floorOf, SNAP_RADIUS_MM } from '../chimney/chimney-wall-test-support'
import { wallFaceLines, type WallFaceLine } from '../chimney/wall-face-lines'
import { distance } from '../geometry/point'
import { segmentIntersection } from '../geometry/segment'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, leftNormal, subtract, unit } from '../geometry/vector'
import type { Point, Wall } from '../model/types'
import { snapped } from './mixed-junction-test-support'
import { at, deriveDrawing, outlineOf, wallOf } from './partition-end-test-support'
import { planArbitrary, PROPERTY_RUNS } from './plan-arbitraries-test-support'
import { uncoveredArea } from './wall-cover-test-support'
import { solidOf } from './wall-cut-test-support'
import { isPointFootprint } from './wall-footprint'
import { wallJunctions } from './wall-junctions'

const SEED = 7
/** The most ground, in square millimeters, that cutting a piece back may newly leave open. */
const LOSS_LIMIT_MM2 = 100

const openGround = (walls: readonly Wall[]): number => uncoveredArea(walls, solidOf(walls))

/** Each face that runs against its edge, from end a to end b, with how far it does. */
function backwardFaces(walls: readonly Wall[]): string[] {
  const { graph, footprints } = deriveDrawing(walls)
  return graph.edges.flatMap((edge, index) => {
    const along = unit(subtract(graph.vertices[edge.b]!, graph.vertices[edge.a]!))
    const { aPlus, bPlus, aMinus, bMinus } = footprints[index]!
    const runs = {
      plus: dot(subtract(bPlus, aPlus), along),
      minus: dot(subtract(bMinus, aMinus), along),
    }
    return Object.entries(runs)
      .filter(([, run]) => run < -LENGTH_TOLERANCE_MM)
      .map(([side, run]) => `${edge.wallId} ${side} ${Math.round(run)}`)
  })
}

/** Whether two opposite sides of the outline meet away from its corners. */
function crossesItself(outline: readonly Point[]): boolean {
  const [a, b, c, d] = outline as [Point, Point, Point, Point]
  const oppositeSides = [
    [a, b, c, d],
    [b, c, d, a],
  ] as const
  return oppositeSides.some((ends) => {
    const hit = segmentIntersection(...ends)
    return hit !== null && ends.every((end) => distance(hit, end) > LENGTH_TOLERANCE_MM)
  })
}

/** A 450 mm wall leaves the 114 mm wall 400 mm above the 300 mm wall that ends just past it. */
const betweenTwoJunctions = (): Wall[] => [
  wallOf('long', [at(0, -3000), at(0, 3000)], 114),
  wallOf('west', [at(-3000, 0), at(150, 0)], 300),
  wallOf('slant', [at(0, 400), at(1500, 400 - 1500 * Math.sqrt(3))], 450),
]

/** Two partitions that cross a 300 mm wall from opposite sides, `apart` millimeters apart. */
const partitionsFromBothSides = (apart: number): Wall[] => [
  wallOf('through', [at(-3000, 0), at(3000, 0)], 300),
  wallOf('north', [at(0, 3000), at(0, -50)]),
  wallOf('south', [at(apart, -3000), at(apart, 50)]),
]

describe('a short piece between two junctions with one backward face', () => {
  it('has no backward face and leaves no more ground open', () => {
    const walls = betweenTwoJunctions()

    expect(backwardFaces(walls)).toEqual([])
    expect(openGround(walls)).toBeLessThan(18_983 + LOSS_LIMIT_MM2)
  })

  it('has both corners of that face where its two ends cross', () => {
    const piece = deriveDrawing(betweenTwoJunctions()).footprints[1]!
    const crossing = at(-5.06, 150)
    const expected = [at(-57, 150), at(-57, 400), crossing, crossing]

    expect(snapped([outlineOf(piece)], [expected])).toEqual([expected])
  })

  it('leaves the fills of the junctions as they are', () => {
    const fills = deriveDrawing(betweenTwoJunctions()).fills.map(({ polygon }) => polygon)
    const expected = [
      [at(57, -150), at(57, 150), at(-57, 150), at(-57, -150)],
      [at(57, -148.7), at(57, 751.3), at(-57, 400)],
    ]

    expect(snapped(fills, expected)).toEqual(expected)
  })

  it('leaves the corners of an edge that is clear of its ends', () => {
    const { footprints } = deriveDrawing(betweenTwoJunctions())
    const clear = [footprints[0]!, footprints[3]!].map(outlineOf)
    const expected = [
      [at(-57, -3000), at(-57, -150), at(57, -150), at(57, -3000)],
      [at(-3000, 150), at(-57, 150), at(-57, -150), at(-3000, -150)],
    ]

    expect(snapped(clear, expected)).toEqual(expected)
  })

  it('gives no wall face line that runs against its wall', () => {
    const walls = betweenTwoJunctions()
    const runsAgainst = ({ start, end, positiveSide }: WallFaceLine): boolean =>
      walls.some((wall) => {
        const along = unit(subtract(wall.end, wall.start))
        const normal = leftNormal(wall.start, wall.end)
        const side = (positiveSide ? wall.thickness : -wall.thickness) / 2
        const onFace = [start, end].every(
          (point) => Math.abs(dot(subtract(point, wall.start), normal) - side) < 1,
        )
        const run = dot(subtract(end, start), along)
        return onFace && (positiveSide ? run : -run) < -LENGTH_TOLERANCE_MM
      })

    expect(wallFaceLines(floorOf(walls)).filter(runsAgainst)).toEqual([])
  })
})

describe('a short piece between two partitions that come from opposite sides', () => {
  it('draws nothing where both of its faces run backward', () => {
    const walls = partitionsFromBothSides(20)
    const { graph, footprints } = deriveDrawing(walls)
    const short = graph.edges.findIndex(
      ({ a, b }) => Math.round(distance(graph.vertices[a]!, graph.vertices[b]!)) === 20,
    )

    expect(isPointFootprint(footprints[short]!)).toBe(true)
    expect(backwardFaces(walls)).toEqual([])
    expect(openGround(walls)).toBeLessThan(1)
  })

  it('keeps both faces forward and the walls whole 60 mm apart', () => {
    const walls = partitionsFromBothSides(60)

    expect(backwardFaces(walls)).toEqual([])
    expect(openGround(walls)).toBeLessThan(1)
  })
})

const ORIGIN = at(0, 0)
const thickEnd = (thickness: number, lengthMm: number): Wall[] => [
  wallOf('long', [at(-3000, 0), ORIGIN], 610),
  wallOf(
    'stub',
    [ORIGIN, at(lengthMm * Math.cos((2 * Math.PI) / 9), lengthMm * Math.sin((2 * Math.PI) / 9))],
    thickness,
  ),
]

describe.each([
  {
    piece: 'a stub at a right angle to the end of a wall of its thickness',
    walls: [wallOf('long', [ORIGIN, at(3000, 0)]), wallOf('stub', [ORIGIN, at(0, 30)])],
    openMm2: 1175,
  },
  { piece: 'a 300 mm stub at a bend of 40 degrees', walls: thickEnd(300, 100), openMm2: 7104 },
  { piece: 'a 114 mm stub at a bend of 40 degrees', walls: thickEnd(114, 30), openMm2: 0 },
])('$piece', ({ walls, openMm2 }) => {
  it('has no backward face and leaves no more ground open', () => {
    expect(backwardFaces(walls)).toEqual([])
    expect(openGround(walls)).toBeLessThan(openMm2 + LOSS_LIMIT_MM2)
  })
})

describe.each([
  {
    plan: 'a stub at a right angle to the end of a wall of its thickness',
    walls: [wallOf('long', [ORIGIN, at(3000, 0)]), wallOf('stub', [ORIGIN, at(0, 30)])],
    pointer: at(32, 45),
    stands: { position: at(57, 362), rotation: 0 },
  },
  {
    plan: 'a short piece between two junctions',
    walls: betweenTwoJunctions(),
    pointer: at(-5, 152),
    stands: { position: at(-362, 455), rotation: Math.PI / 2 },
  },
])('the chimney snap beside $plan', ({ walls, pointer, stands }) => {
  const faces = wallFaceLines(floorOf(walls))

  it('is offered no wall face line whose ends coincide', () => {
    const tooShort = faces.filter(({ start, end }) => distance(start, end) < LENGTH_TOLERANCE_MM)

    expect(tooShort).toEqual([])
  })

  it('stands the stack flush on the face that is left', () => {
    const pose = chimneyPoseAgainstWall(pointer, { faces, toleranceMm: SNAP_RADIUS_MM })!

    expect(pose.position.x).toBeCloseTo(stands.position.x)
    expect(pose.position.y).toBeCloseTo(stands.position.y)
    expect(pose.rotation).toBeCloseTo(stands.rotation)
  })
})

describe('the pieces of generated plans', () => {
  it('have no backward face and do not cross themselves', () => {
    fc.assert(
      fc.property(planArbitrary(), ({ walls }) => {
        const outlines = deriveDrawing(walls).footprints.map(outlineOf)
        expect(backwardFaces(walls)).toEqual([])
        expect(outlines.filter(crossesItself)).toEqual([])
      }),
      { seed: SEED, numRuns: PROPERTY_RUNS },
    )
  })

  // The sampled plans that hold such a piece, with the ground that each of them leaves open while
  // its pieces are not cut back.
  it.each([
    { run: 8, openMm2: 12_700 },
    { run: 56, openMm2: 10_708 },
    { run: 128, openMm2: 1250 },
    { run: 148, openMm2: 2813 },
  ])('leave no more ground open in sampled plan $run', ({ run, openMm2 }) => {
    const plans = fc.sample(planArbitrary(), { seed: SEED, numRuns: PROPERTY_RUNS })
    const { walls } = plans[run - 1]!
    const { graph, thicknesses } = deriveDrawing(walls)
    const { footprints, endFootprints } = wallJunctions(graph, thicknesses)

    expect(footprints, 'the sampled plan still holds a piece that is cut back').not.toEqual(
      endFootprints,
    )
    expect(openGround(walls)).toBeLessThan(openMm2 + LOSS_LIMIT_MM2)
  })
})
