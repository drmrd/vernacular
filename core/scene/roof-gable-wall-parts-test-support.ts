import { expect } from 'vitest'
import { clipToHalfPlanes, insideHalfPlanes } from '../geometry/convex-clip'
import { distance } from '../geometry/point'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, leftNormal, subtract, unit } from '../geometry/vector'
import { createEmptyProject, createFloor } from '../model/factories'
import type { Point, Project, Wall } from '../model/types'
import { roofOfCorners, totalArea } from '../roof/joined-roof-samples-test-support'
import { expectWellShapedFace } from '../roof/roof-samples-test-support'
import type { GableWallCorner, GableWallNode, GableWallPart } from './roof-gable-walls'
import { nodesOf } from './nodes-of'
import { roofKind } from './roof-kind'
import type { RoofSceneNode } from './roof-scene-node'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const AREA_TOLERANCE_MM2 = 1
const HEIGHT_TOLERANCE_MM = 0.01
const HUNDREDTHS = 100
const PLATE_MM = 2700

/** A height over the plan, in millimeters above the host floor. */
export type Surface = (point: Point) => number

/** One corner as plan x, plan y, bottom, and top. */
export type CornerRow = [x: number, y: number, bottom: number, top: number]

const rounded = (value: number): number => Math.round(value * HUNDREDTHS) / HUNDREDTHS + 0

/** A gable roof whose eave on the north side is not square to its two gable sides. */
export function skewedGableRoof() {
  return roofOfCorners('roof-skewed', [
    { point: { x: 0, y: 0 }, kind: 'eave' },
    { point: { x: 10000, y: 0 }, kind: 'gable' },
    { point: { x: 10000, y: 6000 }, kind: 'eave' },
    { point: { x: 0, y: 4000 }, kind: 'gable' },
  ])
}

export function floorWith(walls: Wall[] = [], elevation = 0) {
  return createFloor('Ground', { id: 'f1', elevation, defaultCeilingHeight: PLATE_MM, walls })
}

/** The node of one roof of a building, derived as the project deriver does it. */
export function nodeOf(building: Pick<Project, 'floors'>, roofId: string): RoofSceneNode {
  const empty = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  const graph = createSceneGraphDeriver()({ ...empty, ...building })
  const node = nodesOf(graph, roofKind).find((candidate) => candidate.roofId === roofId)
  if (node === undefined) throw new Error(`no roof node ${roofId}`)
  return node
}

/** The four corners of a part that runs the whole strip between two plan places along x or y. */
export function strip(
  [x0, x1]: [number, number],
  [y0, y1]: [number, number],
  top: Surface,
): CornerRow[] {
  return onPlate(
    [x0, x1].flatMap((x) => [y0, y1].map((y): [number, number] => [x, y])),
    top,
  )
}

/** The corners at these plan places, from the plate up to the surface. */
export function onPlate(places: readonly [number, number][], top: Surface): CornerRow[] {
  return places.map(([x, y]) => [x, y, PLATE_MM, top({ x, y })])
}

export function wallOf(node: RoofSceneNode, edgeId: string): GableWallNode {
  const wall = node.gableWalls.find((candidate) => candidate.edgeId === edgeId)
  if (wall === undefined) throw new Error(`no gable wall on edge ${edgeId}`)
  return wall
}

export function partsOf(wall: GableWallNode): readonly GableWallPart[] {
  expect(wall.parts, `the parts of the ${wall.edgeId} gable wall`).toBeDefined()
  expect(wall.parts.length).toBeGreaterThan(0)
  return wall.parts
}

export function cornersOfWall(wall: GableWallNode): GableWallCorner[] {
  return partsOf(wall).flatMap((part) => [...part.corners])
}

const rowsInOrder = (rows: readonly CornerRow[]): string[] =>
  rows.map((row) => row.map(rounded).join(' ')).sort()

/** Expects the parts of the wall to have these corners, whatever the order of parts and corners. */
export function expectParts(wall: GableWallNode, expected: readonly CornerRow[][]): void {
  const actual = partsOf(wall).map((part) =>
    rowsInOrder(part.corners.map((c): CornerRow => [c.point.x, c.point.y, c.bottom, c.top])),
  )
  expect(actual.sort()).toEqual(expected.map(rowsInOrder).sort())
}

/** The distance along the edge, and from the edge line toward the inside of the roof. */
function placeOn({ from, to }: GableWallNode, point: Point) {
  const offset = subtract(point, from)
  return { along: dot(offset, unit(subtract(to, from))), across: dot(offset, leftNormal(from, to)) }
}

const near = (a: number, b: number): boolean => Math.abs(a - b) <= LENGTH_TOLERANCE_MM

function faceLines({ centerOffset, thickness }: GableWallNode) {
  return { outside: centerOffset - thickness / 2, inside: centerOffset + thickness / 2 }
}

function sideName(wall: GableWallNode, from: Point, to: Point) {
  const ends = [placeOn(wall, from).across, placeOn(wall, to).across]
  const { outside, inside } = faceLines(wall)
  if (ends.every((across) => near(across, outside))) return 'outside'
  return ends.every((across) => near(across, inside)) ? 'inside' : 'end'
}

function expectInStrip(wall: GableWallNode, part: GableWallPart, pastEndsMm: number): void {
  const { outside, inside } = faceLines(wall)
  for (const { point } of part.corners) {
    const { along, across } = placeOn(wall, point)
    expect(across).toBeGreaterThanOrEqual(outside - LENGTH_TOLERANCE_MM)
    expect(across).toBeLessThanOrEqual(inside + LENGTH_TOLERANCE_MM)
    expect(along).toBeGreaterThanOrEqual(-pastEndsMm - LENGTH_TOLERANCE_MM)
    expect(along).toBeLessThanOrEqual(
      distance(wall.from, wall.to) + pastEndsMm + LENGTH_TOLERANCE_MM,
    )
  }
}

function expectSidesNamed(wall: GableWallNode, { corners, sides }: GableWallPart): void {
  const expected = corners.map(({ point }, index) =>
    sideName(wall, point, corners[(index + 1) % corners.length]!.point),
  )
  expect(sides).toEqual(expected)
}

function overlapArea(grounds: readonly Point[][]): number {
  const shared = grounds.flatMap((ground, index) =>
    grounds.slice(index + 1).map((other) => clipToHalfPlanes(ground, insideHalfPlanes(other))),
  )
  return totalArea(shared)
}

/**
 * Expects convex parts that lie in the wall's strip, do not overlap, cover `areaMm2` of it, and
 * name each side by the face line it lies on. A wall that ends on a miter runs `pastEndsMm` past
 * the end of its edge there.
 */
export function expectTiling(wall: GableWallNode, areaMm2: number, pastEndsMm = 0): void {
  const parts = partsOf(wall)
  const grounds = parts.map((part) => part.corners.map(({ point }) => point))
  for (const [index, part] of parts.entries()) {
    expectWellShapedFace(grounds[index]!)
    expectInStrip(wall, part, pastEndsMm)
    expectSidesNamed(wall, part)
  }
  expect(Math.abs(totalArea(grounds) - areaMm2)).toBeLessThan(AREA_TOLERANCE_MM2)
  expect(overlapArea(grounds)).toBeLessThan(AREA_TOLERANCE_MM2)
}

const meets = (surface: Surface, { point, top }: GableWallCorner): boolean =>
  Math.abs(surface(point) - top) <= HEIGHT_TOLERANCE_MM

/** Expects each part to lie under one of the planes, its every top corner on the lowest there. */
export function expectTopsOnLowest(wall: GableWallNode, planes: readonly Surface[]): void {
  const lowest: Surface = (point) => Math.min(...planes.map((plane) => plane(point)))
  for (const { corners } of partsOf(wall)) {
    expect(corners.filter((corner) => !meets(lowest, corner))).toEqual([])
    const shared = planes.filter((plane) => corners.every((corner) => meets(plane, corner)))
    expect(shared.length, 'the planes that hold every top corner of a part').toBeGreaterThan(0)
  }
}

export function expectBottomsOn(wall: GableWallNode, surface: Surface): void {
  for (const { point, bottom, top } of cornersOfWall(wall)) {
    expect(Math.abs(bottom - surface(point))).toBeLessThanOrEqual(HEIGHT_TOLERANCE_MM)
    expect(top).toBeGreaterThanOrEqual(bottom - LENGTH_TOLERANCE_MM)
  }
}

/** The different bottom heights, lowest first, of the corners at the plan places that `keep` takes. */
export function bottomsAt(wall: GableWallNode, keep: (point: Point) => boolean): number[] {
  const bottoms = cornersOfWall(wall)
    .filter((corner) => keep(corner.point))
    .map((corner) => rounded(corner.bottom))
  return [...new Set(bottoms)].sort((a, b) => a - b)
}

/** The different bottom heights of the corners on each face line. */
export function bottomsByFace(wall: GableWallNode) {
  const { outside, inside } = faceLines(wall)
  const on = (line: number): number[] => {
    const corners = cornersOfWall(wall).filter((c) => near(placeOn(wall, c.point).across, line))
    return [...new Set(corners.map((corner) => rounded(corner.bottom)))]
  }
  return { outside: on(outside), inside: on(inside) }
}

/** Whether two corners face each other across the wall and differ in top height. */
export function hasTopsThatDifferAcross(wall: GableWallNode): boolean {
  const { outside, inside } = faceLines(wall)
  const placed = cornersOfWall(wall).map((c) => ({ ...placeOn(wall, c.point), top: c.top }))
  return placed.some((first) =>
    placed.some(
      (second) =>
        near(first.across, outside) &&
        near(second.across, inside) &&
        near(first.along, second.along) &&
        Math.abs(first.top - second.top) > HEIGHT_TOLERANCE_MM,
    ),
  )
}
