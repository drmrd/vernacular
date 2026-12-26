import { describe, expect, it } from 'vitest'

import { pointInPolygon, polygonArea } from '../geometry/polygon'
import { dot, shift, subtract, unit } from '../geometry/vector'
import type { WallFaceGap } from '../geometry/wall-face'
import type { Point, Wall } from '../model/types'
import { isSimplePolygon } from './junction-fill-test-support'
import { at, turned, wallOf } from './partition-end-test-support'
import {
  areaOutsideWalls,
  type ClearSpan,
  coveredAreaOf,
  uncoveredArea,
} from './wall-cover-test-support'
import { cutWalls } from './wall-cut'
import { buildWallGraph } from './wall-graph'

const RUN_MM = 3000
const THICK = 600
const THIN = 114
const TURNS = [0, 33, 90, 200]
const WHOLE_MM2 = 0
/** Half a square millimeter, far below one pixel of any plan. */
const AREA_DIGITS = 0

function farAt(degrees: number, length = RUN_MM): Point {
  const angle = (degrees * Math.PI) / 180
  return at(length * Math.cos(angle), length * Math.sin(angle))
}

/** Walls that leave the origin, each given as a thickness and a heading in degrees. */
function star(...arms: readonly (readonly [thickness: number, degrees: number])[]): Wall[] {
  return arms.map(([thickness, degrees], index) =>
    wallOf(`arm-${index}`, [at(0, 0), farAt(degrees)], thickness),
  )
}

const through = (thickness: number): Wall =>
  wallOf('through', [at(-RUN_MM, 0), at(RUN_MM, 0)], thickness)

/** A wall of `partition` mm that ends on the center line of a wall of `thickness` mm. */
const tee = (partition: number, thickness: number, degrees = 270): Wall[] => [
  through(thickness),
  wallOf('partition', [farAt(degrees), at(0, 0)], partition),
]

/** The solid rings of the walls, cut at the clear spans, and the graph they come from. */
function solidOf(walls: readonly Wall[], clear: readonly ClearSpan[] = []): readonly Point[][] {
  const graph = buildWallGraph(walls)
  const thicknessByEdge = graph.edges.map(
    (edge) => walls.find((wall) => wall.id === edge.wallId)!.thickness,
  )
  const gapsByEdge = graph.edges.map((edge): WallFaceGap[] => {
    const start = graph.vertices[edge.a]!
    const along = unit(subtract(graph.vertices[edge.b]!, start))
    return clear
      .filter(({ wall }) => wall.id === edge.wallId)
      .map(({ wall, from, to }) => {
        const axis = unit(subtract(wall.end, wall.start))
        const alongEdge = (distance: number) =>
          dot(subtract(shift(wall.start, axis, distance), start), along)
        return { from: alongEdge(from), to: alongEdge(to) }
      })
  })
  return cutWalls({ graph, thicknessByEdge, gapsByEdge }).solid
}

describe('the solid part of walls that meet at a T', () => {
  for (const degrees of TURNS) {
    it.each([
      [THIN, THICK],
      [THIN, 300],
      [THIN, THIN],
      [200, 200],
      [THICK, THICK],
    ])(`covers a %s mm wall on a %s mm wall turned by ${degrees} degrees`, (partition, thick) => {
      const walls = turned(degrees).walls(tee(partition, thick))
      const solid = solidOf(walls)

      expect(uncoveredArea(walls, solid)).toBeCloseTo(WHOLE_MM2, AREA_DIGITS)
      expect(areaOutsideWalls(walls, solid)).toBeCloseTo(WHOLE_MM2, AREA_DIGITS)
    })
  }

  it.each([210, 240, 300])('covers a partition that comes in at %s degrees', (degrees) => {
    const walls = tee(THIN, THICK, degrees)
    const solid = solidOf(walls)

    expect(uncoveredArea(walls, solid)).toBeCloseTo(WHOLE_MM2, AREA_DIGITS)
    expect(areaOutsideWalls(walls, solid)).toBeCloseTo(WHOLE_MM2, AREA_DIGITS)
  })
})

describe('the solid part of walls that meet at another junction', () => {
  it.each([
    ['a corner that a partition leaves', star([THICK, 0], [THICK, 90], [THIN, 225])],
    ['a corner with a partition inside it', star([THICK, 0], [THICK, 90], [THIN, 45])],
    ['three walls at equal angles', star([200, 0], [200, 120], [200, 240])],
    ['a crossing of thin walls', star([THIN, 0], [THIN, 90], [THIN, 180], [THIN, 270])],
    ['a thin wall across a thick one', star([THICK, 0], [THIN, 90], [THICK, 180], [THIN, 270])],
  ])('covers %s', (_name, walls) => {
    for (const degrees of TURNS) {
      const { walls: turn } = turned(degrees)
      expect(uncoveredArea(turn(walls), solidOf(turn(walls)))).toBeCloseTo(WHOLE_MM2, AREA_DIGITS)
    }
  })
})

describe('the solid part of a wall with an opening at a junction', () => {
  const [wide, partition] = tee(THIN, THICK) as [Wall, Wall]
  const reversed: Wall = { ...wide, start: wide.end, end: wide.start }

  it.each([
    ['across the junction', { wall: wide, from: RUN_MM - 400, to: RUN_MM + 500 }],
    ['across the junction, from its far jamb', { wall: wide, from: RUN_MM + 500, to: 2600 }],
    ['up to the junction', { wall: wide, from: RUN_MM - 900, to: RUN_MM }],
    ['from the junction on', { wall: wide, from: RUN_MM, to: RUN_MM + 900 }],
    ['across the junction of a wall drawn back', { wall: reversed, from: 2700, to: 3500 }],
  ])('leaves an opening clear that lies %s', (_name, opening) => {
    const walls = [opening.wall, partition]
    const solid = solidOf(walls, [opening])

    expect(coveredAreaOf(opening, solid)).toBeCloseTo(WHOLE_MM2, AREA_DIGITS)
    expect(uncoveredArea(walls, solid, [opening])).toBeCloseTo(WHOLE_MM2, AREA_DIGITS)
  })

  it('leaves an opening clear across a junction that the first wall is drawn away from', () => {
    const walls = [...star([THIN, 90]), wide]
    const opening = { wall: wide, from: RUN_MM - 400, to: RUN_MM + 500 }

    const solid = solidOf(walls, [opening])

    expect(coveredAreaOf(opening, solid)).toBeCloseTo(WHOLE_MM2, AREA_DIGITS)
  })

  it.each([
    ['40 mm past the junction', RUN_MM + 40, RUN_MM + 940],
    ['40 mm before the junction', RUN_MM - 940, RUN_MM - 40],
  ])('covers the wall up to a jamb that stands %s', (_name, from, to) => {
    const opening = { wall: wide, from, to }

    const solid = solidOf([wide, partition], [opening])

    expect(coveredAreaOf(opening, solid)).toBeCloseTo(WHOLE_MM2, AREA_DIGITS)
    expect(uncoveredArea([wide, partition], solid, [opening])).toBeCloseTo(WHOLE_MM2, AREA_DIGITS)
  })

  it('covers a slanted partition up to a jamb beside the thick wall', () => {
    const slanted = wallOf('partition', [at(0, 0), farAt(30)])
    const opening = { wall: slanted, from: 650, to: 1550 }

    const solid = solidOf([wide, slanted], [opening])

    expect(uncoveredArea([wide, slanted], solid, [opening])).toBeCloseTo(WHOLE_MM2, AREA_DIGITS)
  })

  it('leaves the junction whole beside an opening that lies clear of it', () => {
    const opening = { wall: wide, from: RUN_MM + 200, to: RUN_MM + 1100 }

    const solid = solidOf([wide, partition], [opening])

    expect(uncoveredArea([wide, partition], solid, [opening])).toBeCloseTo(WHOLE_MM2, AREA_DIGITS)
  })

  it('clears no more of the junction than the depth of the wall that holds the opening', () => {
    const thin = through(THIN)
    const opening = { wall: thin, from: RUN_MM - 200, to: RUN_MM + 300 }
    const above = at(0, 150)

    const solid = solidOf([thin, ...star([THICK, 60], [THICK, 120])], [opening])

    expect(coveredAreaOf(opening, solid)).toBeCloseTo(WHOLE_MM2, AREA_DIGITS)
    expect(solid.some((ring) => pointInPolygon(above, ring))).toBe(true)
  })

  it('clears the far tip of a junction that a slanted partition draws along the wall', () => {
    const walls = [wide, ...star([THIN, 30])]
    const opening = { wall: wide, from: RUN_MM + 500, to: RUN_MM + 1400 }

    const solid = solidOf(walls, [opening])

    expect(coveredAreaOf(opening, solid)).toBeCloseTo(WHOLE_MM2, AREA_DIGITS)
  })

  it.each([0, 20])(
    'keeps the thick wall whole beside a door that starts inside it, the partition ending %s mm on',
    (past) => {
      const ending = wallOf('partition', [at(0, -RUN_MM), at(0, past)])
      const door = { wall: ending, from: RUN_MM - 1000, to: RUN_MM - 100 }

      expect(uncoveredArea([wide], solidOf([wide, ending], [door]))).toBeCloseTo(
        WHOLE_MM2,
        AREA_DIGITS,
      )
    },
  )
})

describe('the rings of the solid part', () => {
  const crossedFaces = [
    through(THIN),
    wallOf('left', [at(0, 0), farAt(45)]),
    wallOf('right', [at(60, 0), at(60 - RUN_MM, RUN_MM)]),
  ]

  it.each([
    ['walls drawn toward the junction', tee(THIN, THICK)],
    ['walls drawn away from the junction', star([THICK, 0], [THIN, 90], [THIN, 200])],
    ['a short piece whose faces cross', crossedFaces],
  ])('are simple and run counterclockwise for %s', (_name, walls) => {
    const solid = solidOf(walls)

    expect(solid.length).toBeGreaterThan(walls.length)
    for (const ring of solid) {
      expect(polygonArea(ring)).toBeGreaterThan(0)
      expect(isSimplePolygon(ring)).toBe(true)
    }
  })

  it('are one for each wall and one for the junction, also where the junction has a hollow side', () => {
    const walls = star([THICK, 0], [THIN, 45], [300, 180])

    expect(solidOf(walls)).toHaveLength(walls.length + 1)
  })

  it('leave the junction in one ring where every opening lies clear of it', () => {
    const [thick, partition, on] = star([THICK, 0], [THIN, 45], [300, 180]) as [Wall, Wall, Wall]
    const openings = [thick, on].map((wall) => ({ wall, from: 1500, to: 2400 }))

    expect(solidOf([thick, partition, on], openings)).toHaveLength(6)
  })

  it('gives the standing stretches of each edge in the order of the graph', () => {
    const graph = buildWallGraph([through(THIN)])

    const { stretches } = cutWalls({
      graph,
      thicknessByEdge: [THIN],
      gapsByEdge: [[{ from: 1000, to: 2000 }]],
    })

    expect(stretches).toHaveLength(1)
    expect(stretches[0]!.map(({ plusFace }) => plusFace.map(({ x }) => x))).toEqual([
      [-RUN_MM, -RUN_MM + 1000],
      [-RUN_MM + 2000, RUN_MM],
    ])
  })
})
