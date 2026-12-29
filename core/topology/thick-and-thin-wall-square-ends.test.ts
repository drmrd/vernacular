import { describe, expect, it } from 'vitest'

import { distance } from '../geometry/point'
import { createWall } from '../model/factories'
import type { Point, Wall } from '../model/types'
import { cornersAtVertex } from './derivation-property-checks-test-support'
import { todaysGraphAndThickness } from './plan-geometry-test-support'
import { wallFootprints } from './wall-footprint'

const THICK = 610
const THIN = 114
const ORIGIN = { x: 0, y: 0 }
const RUN_MM = 3000

function wall(id: string, ends: readonly [Point, Point], thickness: number): Wall {
  return createWall(ends[0], ends[1], { id, thickness })
}

/** The two corners that the sole edge of a wall has at the origin. */
function cornersAtOrigin(walls: readonly Wall[], wallId: string): Point[] {
  const { graph, thicknessByEdge } = todaysGraphAndThickness(walls)
  const footprints = wallFootprints(graph, thicknessByEdge)
  const edgeIndex = graph.edges.findIndex((edge) => edge.wallId === wallId)
  const vertexIndex = graph.vertices.findIndex((vertex) => distance(vertex, ORIGIN) === 0)
  return cornersAtVertex(graph, footprints, { edgeIndex, vertexIndex })
}

function near({ x, y }: Point): Point {
  return { x: expect.closeTo(x, 2) as number, y: expect.closeTo(y, 2) as number }
}

function expectPoints(actual: readonly Point[], expected: readonly Point[]): void {
  expect(actual).toHaveLength(expected.length)
  for (const point of expected) {
    expect(actual).toContainEqual(near(point))
  }
}

/** A wall that runs east to the origin and one that runs north from there to a free end. */
function corner(run: number, end: { thickness: number; length: number }): Wall[] {
  return [
    wall('run', [{ x: -RUN_MM, y: 0 }, ORIGIN], run),
    wall('end', [ORIGIN, { x: 0, y: end.length }], end.thickness),
  ]
}

describe('a short thin end at the corner of a thick wall', () => {
  it.each([100, 250])(
    'keeps both ends square when the thin end of %s mm stops short of the thick face',
    (length) => {
      const walls = corner(THICK, { thickness: THIN, length })

      expectPoints(cornersAtOrigin(walls, 'run'), [
        { x: 0, y: THICK / 2 },
        { x: 0, y: -THICK / 2 },
      ])
      expectPoints(cornersAtOrigin(walls, 'end'), [
        { x: THIN / 2, y: 0 },
        { x: -THIN / 2, y: 0 },
      ])
    },
  )

  it('joins once the thin end reaches past the thick face', () => {
    const walls = corner(THICK, { thickness: THIN, length: 400 })
    const joined = [
      { x: -THIN / 2, y: THICK / 2 },
      { x: THIN / 2, y: -THICK / 2 },
    ]

    expectPoints(cornersAtOrigin(walls, 'run'), joined)
    expectPoints(cornersAtOrigin(walls, 'end'), joined)
  })

  it('joins a thin wall of that length whose far end meets another wall', () => {
    const turn = { x: 0, y: 250 }
    const walls = [
      ...corner(THICK, { thickness: THIN, length: turn.y }),
      wall('on', [turn, { x: RUN_MM, y: turn.y }], THIN),
    ]
    const joined = [
      { x: -THIN / 2, y: THICK / 2 },
      { x: THIN / 2, y: -THICK / 2 },
    ]

    expectPoints(cornersAtOrigin(walls, 'run'), joined)
    expectPoints(cornersAtOrigin(walls, 'end'), joined)
  })

  // The joined corner at (-75, 100) lies 50 mm past the free end, so that face of the short end
  // would run backward. Both of its corners lie where the free end crosses the joint.
  it('joins a short end within reach of its own thickness, and cuts it back to its free end', () => {
    const walls = corner(200, { thickness: 150, length: 50 })

    expectPoints(cornersAtOrigin(walls, 'run'), [
      { x: -75, y: 100 },
      { x: 75, y: -100 },
    ])
    expectPoints(cornersAtOrigin(walls, 'end'), [
      { x: -37.5, y: 50 },
      { x: 75, y: -100 },
    ])
  })
})

const PARTITION_DEGREES = 150

/** The point `RUN_MM` from the origin at `degrees`. */
function farAt(degrees: number): Point {
  const angle = (degrees * Math.PI) / 180
  return { x: RUN_MM * Math.cos(angle), y: RUN_MM * Math.sin(angle) }
}

/**
 * A wall that runs east from the origin, another that continues it west, and a partition that
 * leaves the origin at `degrees`; at 150 it bends 30 degrees from the first wall.
 */
function continued(
  east: number,
  west: number,
  { partition = THIN, degrees = PARTITION_DEGREES, westLength = RUN_MM } = {},
): Wall[] {
  return [
    wall('east', [ORIGIN, { x: RUN_MM, y: 0 }], east),
    wall('west', [{ x: -westLength, y: 0 }, ORIGIN], west),
    wall('partition', [ORIGIN, farAt(degrees)], partition),
  ]
}

describe('a thick wall that another wall continues in a straight line', () => {
  it('keeps a square end where only a thinner wall continues it', () => {
    const walls = continued(THICK, THIN)

    expectPoints(cornersAtOrigin(walls, 'east'), [
      { x: 0, y: THICK / 2 },
      { x: 0, y: -THICK / 2 },
    ])
  })

  it('keeps a square end where the partition ends on the face of the thicker wall', () => {
    const walls = continued(450, THICK)

    expectPoints(cornersAtOrigin(walls, 'east'), [
      { x: 0, y: 450 / 2 },
      { x: 0, y: -450 / 2 },
    ])
    expectPoints(cornersAtOrigin(walls, 'partition'), onFaceAt(THICK / 2, THIN))
  })
})

/** Where the two faces of the partition of `continued` cross the line at `y`. */
function onFaceAt(y: number, partition: number, degrees = PARTITION_DEGREES): [Point, Point] {
  const angle = (degrees * Math.PI) / 180
  const middle = y / Math.tan(angle)
  const reach = partition / 2 / Math.sin(angle)
  return [
    { x: middle + reach, y },
    { x: middle - reach, y },
  ]
}

describe('a partition where a thinner wall continues a thick wall', () => {
  it.each([
    { east: 450, west: 448, partition: THIN },
    { east: THICK, west: 450, partition: THIN },
  ])(
    'ends a $partition mm partition on the face of the $west mm wall and leaves the $east mm wall square',
    ({ east, west, partition }) => {
      const walls = continued(east, west, { partition })

      expectPoints(cornersAtOrigin(walls, 'partition'), onFaceAt(west / 2, partition))
      expectPoints(cornersAtOrigin(walls, 'east'), [
        { x: 0, y: east / 2 },
        { x: 0, y: -east / 2 },
      ])
    },
  )

  it('ends a thinner run on the face of a thicker partition, which stays square', () => {
    const walls = continued(THIN, 100, { partition: THICK })
    const angle = (PARTITION_DEGREES * Math.PI) / 180
    const across = { x: (THICK / 2) * Math.sin(angle), y: (-THICK / 2) * Math.cos(angle) }
    const onFace = (y: number): Point => ({
      x: (y * Math.cos(angle) - THICK / 2) / Math.sin(angle),
      y,
    })

    expectPoints(cornersAtOrigin(walls, 'partition'), [across, { x: -across.x, y: -across.y }])
    expectPoints(cornersAtOrigin(walls, 'west'), [onFace(100 / 2), onFace(-100 / 2)])
  })

  it('holds a corner on the cap of a thinner wall that is too short to reach it', () => {
    const walls = continued(450, 448, { westLength: 200 })
    const angle = (PARTITION_DEGREES * Math.PI) / 180
    const onCap = (THIN / 2 / Math.sin(angle) + 200) * -Math.tan(angle)

    expect(cornersAtOrigin(walls, 'partition')).toContainEqual(near({ x: -200, y: onCap }))
  })

  it('ends on the face of a thinner wall where both walls of the wedge go on thinner', () => {
    const walls = [...continued(THICK, 450), wall('on', [ORIGIN, farAt(330)], 100)]
    const [onWestFace] = onFaceAt(450 / 2, THIN)

    expect(cornersAtOrigin(walls, 'east')).toContainEqual(near({ x: 0, y: THICK / 2 }))
    expect(cornersAtOrigin(walls, 'partition')).toContainEqual(near(onWestFace))
  })

  it('keeps the partition end square where the thinner face lies past the miter limit', () => {
    const degrees = 175
    const walls = continued(THIN, 100, { partition: THICK, degrees })
    const angle = (degrees * Math.PI) / 180
    const across = { x: (THICK / 2) * Math.sin(angle), y: (-THICK / 2) * Math.cos(angle) }

    expectPoints(cornersAtOrigin(walls, 'partition'), [across, { x: -across.x, y: -across.y }])
  })
})

describe('a partition at an acute angle beside a thick wall that goes on thinner', () => {
  it('leaves the end of the thick wall square and keeps the corner of the partition', () => {
    const degrees = 45
    const walls = continued(450, THIN, { degrees })
    const [onNearFace] = onFaceAt(450 / 2, THIN, degrees)

    expectPoints(cornersAtOrigin(walls, 'east'), [
      { x: 0, y: 450 / 2 },
      { x: 0, y: -450 / 2 },
    ])
    expect(cornersAtOrigin(walls, 'partition')).toContainEqual(near(onNearFace))
  })
})

describe('the shared corner of a wall that a thinner wall or its like continues', () => {
  it.each([120, 90])(
    'stays on the thick wall at %s degrees, where the wedge is not acute',
    (degrees) => {
      const walls = continued(450, THIN, { degrees })
      const [onNearFace] = onFaceAt(450 / 2, THIN, degrees)

      expectPoints(cornersAtOrigin(walls, 'east'), [onNearFace, { x: 0, y: -450 / 2 }])
    },
  )

  it('stays on a wall that is thinner than the partition, though a thinner wall goes on', () => {
    const walls = continued(300, THIN, { partition: 450, degrees: 45 })
    const [onNearFace] = onFaceAt(300 / 2, 450, 45)

    expectPoints(cornersAtOrigin(walls, 'east'), [onNearFace, { x: 0, y: -300 / 2 }])
  })

  it('stays on a thick wall at an acute wedge where no thinner wall goes on', () => {
    const walls = continued(450, 450, { degrees: 45 })
    const [onNearFace] = onFaceAt(450 / 2, THIN, 45)

    expectPoints(cornersAtOrigin(walls, 'east'), [onNearFace, { x: 0, y: -450 / 2 }])
  })
})

describe('a thick wall at an acute partition that would be cut on a slant', () => {
  // The stub is 100 mm long, and the shared corner lies 370 mm along it. That face of the stub would
  // run backward, so both of its corners lie where the free end crosses the joint.
  it('shares a corner past the free end of a short stub, and cuts the stub back to its end', () => {
    const walls = continued(450, 610, { partition: 450, degrees: 112.5, westLength: 100 })
    const [, pastFreeEnd] = onFaceAt(610 / 2, 450, 112.5)
    const whereTheEndsCross = { x: -100, y: (610 * 100) / -pastFreeEnd.x - 610 / 2 }

    expect(cornersAtOrigin(walls, 'partition')).toContainEqual(near(pastFreeEnd))
    expectPoints(cornersAtOrigin(walls, 'west'), [whereTheEndsCross, { x: 0, y: -610 / 2 }])
  })

  it('shares its corners with a partition as thick as itself, beside a thinner wall', () => {
    const walls = continued(450, THIN, { partition: 450, degrees: 45 })
    const [inner] = onFaceAt(450 / 2, 450, 45)
    const shared = [inner, { x: -inner.x, y: -inner.y }]

    expectPoints(cornersAtOrigin(walls, 'east'), shared)
    expectPoints(cornersAtOrigin(walls, 'partition'), shared)
  })
})
