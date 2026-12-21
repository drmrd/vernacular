import { expect } from 'vitest'
import { OUTLINE_TOLERANCE_MM } from '../geometry/tolerance'
import { createEmptyProject, createFloor, createWall } from '../model/factories'
import type { Porch } from '../model/porch'
import type { Point, Project, Wall } from '../model/types'
import type { PorchPlacement } from './porch-placement'

export const FLOOR_ID = 'ground'
const HALF_TURN_DEGREES = 180
const HOUSE_WIDTH_MM = 10000
const HOUSE_DEPTH_MM = 6000
const PARTITION_X_MM = 5000
const DEFAULT_THICKNESS_MM = 200

export interface House {
  /** The thickness of every wall; the outer faces stay on the sides of the 10000 by 6000 box. */
  readonly thickness?: number
  /** Adds a partition at x = 5000, which makes two rooms side by side. */
  readonly partition?: boolean
  /** The house, and with it the drawn corners, turned about the origin by this many degrees. */
  readonly turnedDegrees?: number
}

export function turnedAboutTheOrigin(corners: readonly Point[], degrees: number): Point[] {
  const radians = (degrees * Math.PI) / HALF_TURN_DEGREES
  return corners.map(({ x, y }) => ({
    x: x * Math.cos(radians) - y * Math.sin(radians),
    y: x * Math.sin(radians) + y * Math.cos(radians),
  }))
}

function wallBetween(id: string, ends: Point[], thickness: number): Wall {
  const [start, end] = ends as [Point, Point]
  return createWall(start, end, { id, thickness })
}

function outerRuns(thickness: number): [string, Point[]][] {
  const near = thickness / 2
  const farX = HOUSE_WIDTH_MM - near
  const farY = HOUSE_DEPTH_MM - near
  return [
    [
      'wall-south',
      [
        { x: 0, y: near },
        { x: HOUSE_WIDTH_MM, y: near },
      ],
    ],
    [
      'wall-east',
      [
        { x: farX, y: 0 },
        { x: farX, y: HOUSE_DEPTH_MM },
      ],
    ],
    [
      'wall-north',
      [
        { x: HOUSE_WIDTH_MM, y: farY },
        { x: 0, y: farY },
      ],
    ],
    [
      'wall-west',
      [
        { x: near, y: HOUSE_DEPTH_MM },
        { x: near, y: 0 },
      ],
    ],
  ]
}

function partitionRun(thickness: number): [string, Point[]] {
  return [
    'wall-middle',
    [
      { x: PARTITION_X_MM, y: thickness / 2 },
      { x: PARTITION_X_MM, y: HOUSE_DEPTH_MM - thickness / 2 },
    ],
  ]
}

/** The walls of the house: their outer faces lie on x = 0, y = 0, x = 10000, and y = 6000. */
export function houseWalls({
  thickness = DEFAULT_THICKNESS_MM,
  partition = false,
  turnedDegrees = 0,
}: House): Wall[] {
  const runs = [...outerRuns(thickness), ...(partition ? [partitionRun(thickness)] : [])]
  return runs.map(([id, ends]) =>
    wallBetween(id, turnedAboutTheOrigin(ends, turnedDegrees), thickness),
  )
}

/** A project whose one floor has the house; the project period is Victorian. */
export function projectWith(house: House): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: FLOOR_ID, walls: houseWalls(house) })]
  return project
}

export function placed(placement: PorchPlacement): Porch {
  if (!('porch' in placement)) throw new Error(`Expected a porch, got ${placement.refusal}`)
  return placement.porch
}

function signedArea(corners: readonly Point[]): number {
  return (
    corners.reduce((sum, corner, index) => {
      const next = corners[(index + 1) % corners.length] as Point
      return sum + (corner.x * next.y - next.x * corner.y)
    }, 0) / 2
  )
}

/**
 * Asserts the outline has these corners, in this order but starting at any of them, counterclockwise,
 * each within a millimeter.
 */
export function expectOutlineCorners(
  porch: Pick<Porch, 'outline'>,
  expected: readonly Point[],
): void {
  const actual = porch.outline.map((edge) => edge.start)
  expect(actual).toHaveLength(expected.length)
  const first = actual.findIndex(
    (corner) =>
      Math.hypot(corner.x - (expected[0] as Point).x, corner.y - (expected[0] as Point).y) <=
      OUTLINE_TOLERANCE_MM,
  )
  expect(first, 'the outline has the first expected corner').toBeGreaterThanOrEqual(0)
  expected.forEach((corner, index) => {
    const found = actual[(first + index) % actual.length] as Point
    expect(Math.abs(found.x - corner.x), `x of corner ${index}`).toBeLessThanOrEqual(
      OUTLINE_TOLERANCE_MM,
    )
    expect(Math.abs(found.y - corner.y), `y of corner ${index}`).toBeLessThanOrEqual(
      OUTLINE_TOLERANCE_MM,
    )
  })
  expect(signedArea(actual)).toBeGreaterThan(0)
}

export function attachedCount(porch: Porch): number {
  return porch.outline.filter((edge) => edge.kind === 'attached').length
}
