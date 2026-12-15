import { expect } from 'vitest'
import type { Roof, RoofEdgeKind } from '../model/roof'
import type { Point, Project } from '../model/types'
import type { GableEndWall } from './gable-end-walls'
import { joinedGableEndWalls } from './joined-gable-end-walls'
import { placedOf } from './joined-roof-samples-test-support'
import { createRoof } from './create-roof'
import { placedRoofBodies } from './placed-roof-bodies'
import {
  SAMPLE_OVERHANG_MM,
  SAMPLE_PITCH,
  SAMPLE_PLATE_HEIGHT_MM,
  SAMPLE_RAKE_OVERHANG_MM,
} from './roof-samples-test-support'
import { othersOf } from './visible-roof-faces-test-support'

/** One piece of a wall: from, to, top at both ends, then bottom at both ends, all in mm. */
export type PieceSpec = [
  fromMm: number,
  toMm: number,
  topAtFrom: number,
  topAtTo: number,
  bottomAtFrom: number,
  bottomAtTo: number,
]

/** The kinds of the south, east, north, and west edges of a rectangle, in that order. */
export type RectangleKinds = [
  south: RoofEdgeKind,
  east: RoofEdgeKind,
  north: RoofEdgeKind,
  west: RoofEdgeKind,
]

/** A roof of the sample pitch, overhangs, and plate over the rectangle between the two corners. */
export function rectangleRoof(
  id: string,
  { southWest, northEast }: { southWest: Point; northEast: Point },
  [south, east, north, west]: RectangleKinds,
): Roof {
  return createRoof({
    id,
    edges: [
      { id: 'south', start: southWest, kind: south },
      { id: 'east', start: { x: northEast.x, y: southWest.y }, kind: east },
      { id: 'north', start: northEast, kind: north },
      { id: 'west', start: { x: southWest.x, y: northEast.y }, kind: west },
    ],
    pitch: SAMPLE_PITCH,
    overhang: SAMPLE_OVERHANG_MM,
    rakeOverhang: SAMPLE_RAKE_OVERHANG_MM,
    plateHeight: SAMPLE_PLATE_HEIGHT_MM,
  })
}

/** The joined gable-end walls of the roof with the given id among the other bodies of the project. */
export function wallsOf(project: Pick<Project, 'floors'>, roofId: string): GableEndWall[] {
  const placed = placedOf(project, roofId)
  return joinedGableEndWalls(placed, othersOf(placedRoofBodies(project), placed))
}

/** The wall on the edge with the given id. */
export function wallOn(walls: readonly GableEndWall[], edgeId: string): GableEndWall {
  const wall = walls.find((candidate) => candidate.edgeId === edgeId)
  if (wall === undefined) throw new Error(`no gable-end wall on edge ${edgeId}`)
  return wall
}

/** Expects the pieces of the wall to be the given ones, in order. */
export function expectPieces(wall: GableEndWall, expected: readonly PieceSpec[]): void {
  expect(wall.pieces).toHaveLength(expected.length)
  for (const [index, spec] of expected.entries()) {
    const piece = wall.pieces[index]
    const actual = [
      piece?.fromMm,
      piece?.toMm,
      piece?.topAtFrom,
      piece?.topAtTo,
      piece?.bottomAtFrom,
      piece?.bottomAtTo,
    ]
    for (const [field, value] of spec.entries()) expect(actual[field]).toBeCloseTo(value)
  }
}
