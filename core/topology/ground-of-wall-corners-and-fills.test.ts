import { describe, expect, it } from 'vitest'

import { pointInPolygon } from '../geometry/polygon'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { createWall } from '../model/factories'
import type { Point, Wall } from '../model/types'
import { junctionFills } from './junction-fill'
import { todaysGraphAndThickness } from './plan-geometry-test-support'
import { bodyOf } from './wall-cover-test-support'
import { longestMiter, wallFootprints } from './wall-footprint'

const WALL_LENGTH = 3000

/** Walls that leave the origin, each given as a thickness and a heading in degrees. */
type Junction = readonly (readonly [thickness: number, degrees: number])[]

function wallsOf(junction: Junction): Wall[] {
  return junction.map(([thickness, degrees], index) => {
    const angle = (degrees * Math.PI) / 180
    const far = { x: WALL_LENGTH * Math.cos(angle), y: WALL_LENGTH * Math.sin(angle) }
    return createWall({ x: 0, y: 0 }, far, { id: `wall-${index}`, thickness })
  })
}

/** What the 3D view draws at the junction: the rings of the wall pieces and of the fills. */
function ringsAt(walls: Wall[]) {
  const { graph, thicknessByEdge } = todaysGraphAndThickness(walls)
  const pieces = wallFootprints(graph, thicknessByEdge).map(({ aPlus, bPlus, bMinus, aMinus }) => [
    aPlus,
    bPlus,
    bMinus,
    aMinus,
  ])
  const fills = junctionFills(graph, thicknessByEdge).map(({ polygon }) => polygon)
  return { pieces, fills }
}

/**
 * How far a point is from the ground that a roof can cut on the wall (ADR-0297, decision 8): as
 * wide as the wall, and lengthened by the longest miter with the thickest wall there.
 */
function distanceOffGround(point: Point, wall: Wall, thickest: number): number {
  const along = (point.x * wall.end.x + point.y * wall.end.y) / WALL_LENGTH
  const across = Math.abs(wall.end.x * point.y - wall.end.y * point.x) / WALL_LENGTH
  const reach = longestMiter(thickest)
  return Math.max(0, across - wall.thickness / 2, -along - reach, along - WALL_LENGTH - reach)
}

const JUNCTIONS: readonly (readonly [string, Junction])[] = [
  [
    'a 135 degree partition',
    [
      [114, 0],
      [250, 45],
      [250, 270],
    ],
  ],
  [
    'walls 45 degrees apart',
    [
      [114, 0],
      [114, 45],
      [250, 90],
      [114, 135],
    ],
  ],
  [
    'walls 75 degrees apart',
    [
      [114, 0],
      [114, 75],
      [365, 150],
    ],
  ],
  [
    'a thin wall square to a thick one',
    [
      [100, 0],
      [600, 90],
    ],
  ],
  [
    'two nearly straight walls beside a third',
    [
      [365, 0],
      [250, 120],
      [610, 170],
    ],
  ],
]

describe('the ground of the wall pieces and fills at a junction of unlike walls', () => {
  it.each(JUNCTIONS)('holds each corner of a wall piece on its own wall: %s', (_name, junction) => {
    const walls = wallsOf(junction)
    const thickest = Math.max(...walls.map(({ thickness }) => thickness))

    const { pieces } = ringsAt(walls)

    const off = pieces.map((piece, index) =>
      Math.max(...piece.map((corner) => distanceOffGround(corner, walls[index]!, thickest))),
    )
    for (const distance of off) expect(distance).toBeLessThanOrEqual(LENGTH_TOLERANCE_MM)
  })

  it.each(JUNCTIONS)('holds each corner of a fill on one of the walls: %s', (_name, junction) => {
    const walls = wallsOf(junction)
    const thickest = Math.max(...walls.map(({ thickness }) => thickness))

    const { fills } = ringsAt(walls)

    const off = fills
      .flat()
      .map((corner) => Math.min(...walls.map((wall) => distanceOffGround(corner, wall, thickest))))
    for (const distance of off) expect(distance).toBeLessThanOrEqual(LENGTH_TOLERANCE_MM)
  })

  it.each([
    {
      where: 'four walls, two of them in line',
      junction: [
        [250, 0],
        [250, 45],
        [114, 90],
        [114, 225],
      ] as const,
      onTop: { x: 139, y: 97 },
    },
    {
      where: 'three walls 30 degrees apart',
      junction: [
        [114, 0],
        [365, 30],
        [365, 60],
      ] as const,
      onTop: { x: 258, y: 189 },
    },
  ])('leaves no hole in a wall top beside $where', ({ junction, onTop }) => {
    const walls = wallsOf(junction)

    const { pieces, fills } = ringsAt(walls)

    expect(walls.some((wall) => pointInPolygon(onTop, bodyOf(wall)))).toBe(true)
    expect([...pieces, ...fills].some((ring) => pointInPolygon(onTop, ring))).toBe(true)
  })
})
