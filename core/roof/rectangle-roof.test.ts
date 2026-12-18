import { describe, expect, it } from 'vitest'
import { addRoofs } from '../commands/handlers/roof-commands'
import {
  GROUND_FLOOR_ID,
  projectWithRoofs,
  roofDispatcher,
} from '../commands/handlers/roof-commands-test-support'
import { LENGTH_TOLERANCE_MM, SUPPORTED_EXTENT_MM } from '../geometry/tolerance'
import type { Point } from '../model/types'
import { checkedRoof, roofFormOf } from '../index'
import type { RoofStartingValues } from './cover-story'
import { rectangleRoof, roofRectangleCorners, type RoofRectangle } from './rectangle-roof'
import { SAMPLE_OVERHANG_MM, SAMPLE_PITCH } from './roof-samples-test-support'

const VALUES: RoofStartingValues = { pitch: SAMPLE_PITCH, overhang: SAMPLE_OVERHANG_MM }
const EAST_MM = 8000
const NORTH_MM = 6000
const TURN_RADIANS = Math.PI / 6
const CLOSE_DIGITS = 6
const SIDES = 4
const OPPOSITE_OFFSET = 2

const ALONG_TURNED: Point = { x: Math.cos(TURN_RADIANS), y: Math.sin(TURN_RADIANS) }
const NORMAL_TURNED: Point = { x: -ALONG_TURNED.y, y: ALONG_TURNED.x }

function at(x: number, y: number): Point {
  return { x, y }
}

function plus(from: Point, direction: Point, length: number): Point {
  return at(from.x + direction.x * length, from.y + direction.y * length)
}

function signedArea(corners: readonly Point[]): number {
  return (
    corners.reduce((sum, corner, index) => {
      const next = corners[(index + 1) % corners.length] ?? corner
      return sum + corner.x * next.y - next.x * corner.y
    }, 0) / 2
  )
}

function expectSameCorners(actual: readonly Point[], expected: readonly Point[]): void {
  expect(actual).toHaveLength(expected.length)
  for (const corner of expected) {
    const match = actual.find(
      (candidate) =>
        Math.abs(candidate.x - corner.x) < 10 ** -CLOSE_DIGITS &&
        Math.abs(candidate.y - corner.y) < 10 ** -CLOSE_DIGITS,
    )
    expect(match, `a corner near ${corner.x}, ${corner.y}`).toBeDefined()
  }
}

function cornerAt(corners: readonly Point[], index: number): Point {
  const corner = corners[index % corners.length]
  if (!corner) throw new Error('The rectangle has four corners')
  return corner
}

function expectOpposite(corners: readonly Point[], first: Point, second: Point): void {
  const index = corners.findIndex(
    (corner) =>
      Math.abs(corner.x - first.x) < 10 ** -CLOSE_DIGITS &&
      Math.abs(corner.y - first.y) < 10 ** -CLOSE_DIGITS,
  )
  expect(index).toBeGreaterThanOrEqual(0)
  const across = cornerAt(corners, index + OPPOSITE_OFFSET)
  expect(across.x).toBeCloseTo(second.x, CLOSE_DIGITS)
  expect(across.y).toBeCloseTo(second.y, CLOSE_DIGITS)
}

function expectSidesParallelOrSquareTo(corners: readonly Point[], along: Point): void {
  expect(corners).toHaveLength(SIDES)
  corners.forEach((corner, index) => {
    const next = cornerAt(corners, index + 1)
    const side = at(next.x - corner.x, next.y - corner.y)
    const crossed = side.x * along.y - side.y * along.x
    const dotted = side.x * along.x + side.y * along.y
    expect(Math.min(Math.abs(crossed), Math.abs(dotted))).toBeCloseTo(0, CLOSE_DIGITS)
  })
}

function rectangleOf(first: Point, second: Point, along?: Point): RoofRectangle {
  return along ? { first, second, along } : { first, second }
}

function cornersOfRoof(rectangle: RoofRectangle): Point[] {
  const roof = rectangleRoof(rectangle, VALUES)
  expect(roof).toBeDefined()
  return roof?.outline.map((edge) => edge.start) ?? []
}

const AXIS_CORNERS = [at(0, 0), at(EAST_MM, 0), at(EAST_MM, NORTH_MM), at(0, NORTH_MM)]

describe('a roof from two opposite corners', () => {
  it('gives a hip roof on the plan axes when no direction is given', () => {
    const rectangle = rectangleOf(at(0, 0), at(EAST_MM, NORTH_MM))
    const roof = rectangleRoof(rectangle, VALUES)

    expectSameCorners(roofRectangleCorners(rectangle), AXIS_CORNERS)
    expectSameCorners(roof?.outline.map((edge) => edge.start) ?? [], AXIS_CORNERS)
    expect(roof?.outline.every((edge) => edge.kind === 'eave')).toBe(true)
    expect(roofFormOf(roof?.outline ?? [])).toBe('hip')
    expect(roof?.pitch).toBe(VALUES.pitch)
    expect(roof?.overhang).toBe(VALUES.overhang)
    expect(roof && checkedRoof(roof)).toEqual(roof)
  })

  it.each([
    ['in the order given', at(0, 0), at(EAST_MM, NORTH_MM)],
    ['in the opposite order', at(EAST_MM, NORTH_MM), at(0, 0)],
    ['on the other diagonal', at(EAST_MM, 0), at(0, NORTH_MM)],
    ['on the other diagonal, opposite order', at(0, NORTH_MM), at(EAST_MM, 0)],
  ])('gives the same four corners counterclockwise for corners %s', (_label, first, second) => {
    const corners = roofRectangleCorners(rectangleOf(first, second))

    expectSameCorners(corners, AXIS_CORNERS)
    expect(signedArea(corners)).toBeGreaterThan(0)
    expectOpposite(corners, first, second)
    expectSameCorners(cornersOfRoof(rectangleOf(first, second)), AXIS_CORNERS)
  })

  it.each([
    ['the x axis', at(1, 0)],
    ['the reverse of the x axis', at(-1, 0)],
    ['the y axis', at(0, 1)],
  ])('treats a direction along %s like no direction', (_label, along) => {
    const corners = roofRectangleCorners(rectangleOf(at(EAST_MM, NORTH_MM), at(0, 0), along))

    expectSameCorners(corners, AXIS_CORNERS)
    expect(signedArea(corners)).toBeGreaterThan(0)
  })

  const first = at(1000, 2000)
  const northEast = plus(plus(first, ALONG_TURNED, EAST_MM), NORMAL_TURNED, NORTH_MM)
  const southEast = plus(plus(first, ALONG_TURNED, EAST_MM), NORMAL_TURNED, -NORTH_MM)
  const turnedCorners = [first, plus(first, ALONG_TURNED, EAST_MM), northEast].concat([
    plus(first, NORMAL_TURNED, NORTH_MM),
  ])
  const otherCorners = [first, plus(first, ALONG_TURNED, EAST_MM), southEast].concat([
    plus(first, NORMAL_TURNED, -NORTH_MM),
  ])

  it.each([
    { label: 'ahead and to the left', from: first, to: northEast, expected: turnedCorners },
    { label: 'behind and to the right', from: northEast, to: first, expected: turnedCorners },
    { label: 'ahead and to the right', from: first, to: southEast, expected: otherCorners },
    { label: 'behind and to the left', from: southEast, to: first, expected: otherCorners },
  ])('turns the rectangle to the direction for a second corner $label', (scenario) => {
    const { from, to, expected } = scenario
    for (const along of [ALONG_TURNED, { x: -ALONG_TURNED.x, y: -ALONG_TURNED.y }]) {
      const corners = roofRectangleCorners(rectangleOf(from, to, along))

      expectSameCorners(corners, expected)
      expect(signedArea(corners)).toBeGreaterThan(0)
      expectOpposite(corners, from, to)
      expectSidesParallelOrSquareTo(corners, along)
      expectSidesParallelOrSquareTo(cornersOfRoof(rectangleOf(from, to, along)), along)
    }
  })

  it.each([
    ['the same point twice', rectangleOf(at(500, 500), at(500, 500))],
    ['two points on a line along the plan x axis', rectangleOf(at(0, 0), at(EAST_MM, 0))],
    ['two points on a line square to the plan x axis', rectangleOf(at(0, 0), at(0, NORTH_MM))],
    [
      'two points on a line along the given direction',
      rectangleOf(at(0, 0), plus(at(0, 0), ALONG_TURNED, EAST_MM), ALONG_TURNED),
    ],
    [
      'two points on a line square to the given direction',
      rectangleOf(at(0, 0), plus(at(0, 0), NORMAL_TURNED, NORTH_MM), ALONG_TURNED),
    ],
  ])('gives no roof for %s', (_label, rectangle) => {
    expect(rectangleRoof(rectangle, VALUES)).toBeUndefined()
  })

  it('gives no roof for a rectangle beyond the supported extent', () => {
    const far = 2 * SUPPORTED_EXTENT_MM

    expect(rectangleRoof(rectangleOf(at(0, 0), at(far, NORTH_MM)), VALUES)).toBeUndefined()
  })

  it('gives a roof that one command adds and one undo removes', () => {
    const project = projectWithRoofs()
    const dispatcher = roofDispatcher(project)
    const roof = rectangleRoof(rectangleOf(at(0, 0), at(EAST_MM, NORTH_MM)), VALUES)
    expect(roof).toBeDefined()

    dispatcher.dispatch(addRoofs(GROUND_FLOOR_ID, roof ? [roof] : []))
    expect(project.floors[0]?.roofs).toHaveLength(1)

    expect(dispatcher.undo()).toBe(true)
    expect(project.floors[0]?.roofs ?? []).toEqual([])
    expect(dispatcher.canUndo()).toBe(false)
  })
})

describe('the corners of a rectangle at the edge of what is accepted', () => {
  const NARROW_MM = 2 * LENGTH_TOLERANCE_MM

  it.each([
    ['no extent along the direction', at(0, NORTH_MM)],
    ['no extent across the direction', at(EAST_MM, 0)],
    [
      'an extent along the direction of exactly the length tolerance',
      at(LENGTH_TOLERANCE_MM, NORTH_MM),
    ],
    [
      'an extent across the direction of exactly the length tolerance',
      at(EAST_MM, LENGTH_TOLERANCE_MM),
    ],
  ])('gives no corners for %s', (_label, second) => {
    expect(roofRectangleCorners(rectangleOf(at(0, 0), second))).toEqual([])
  })

  it.each([
    ['along', at(NARROW_MM, NORTH_MM)],
    ['across', at(EAST_MM, NARROW_MM)],
  ])('gives four corners for an extent %s just over the length tolerance', (_label, second) => {
    expect(roofRectangleCorners(rectangleOf(at(0, 0), second))).toHaveLength(SIDES)
  })
})
