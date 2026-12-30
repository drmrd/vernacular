import { describe, expect, it } from 'vitest'
// Imports through the core barrel on purpose, as the 3D view does.
import {
  builtinBrickSizes,
  builtinCladdingPatterns,
  drawnMotif,
  getEntry,
  inBrickSize,
  patternTiling,
  treatmentForPattern,
  wallFaceUv,
  type PatternFinish,
  type Point,
  type SurfacePattern,
} from '../index'
import { patternShape } from './pattern-shape'

interface LaidBond {
  entry: SurfacePattern
  treatment: PatternFinish
}

/** The bond as a first pick stores it, in the modular brick unless a size is named. */
function bond(patternId: string, sizeId?: string): LaidBond {
  const entry = getEntry(builtinCladdingPatterns, patternId)
  if (entry === undefined) throw new Error(`missing cladding ${patternId}`)
  const first = treatmentForPattern(entry)
  if (first.kind !== 'pattern') throw new Error(`${patternId} is not a pattern`)
  if (sizeId === undefined) return { entry, treatment: first }
  const size = getEntry(builtinBrickSizes, sizeId)
  if (size === undefined) throw new Error(`missing brick size ${sizeId}`)
  return { entry, treatment: inBrickSize(first, size) }
}

function atCourseHeight({ entry, treatment }: LaidBond, courseHeight: number): LaidBond {
  return { entry, treatment: { ...treatment, scale: courseHeight } }
}

interface Face {
  outwardNormal: Point
  start: Point
}

const FRONT: Face = { outwardNormal: { x: 0, y: -1 }, start: { x: 0, y: 0 } }
const EAST: Face = { outwardNormal: { x: 1, y: 0 }, start: { x: 9900, y: 100 } }
const SLANTED: Face = { outwardNormal: { x: 0.6, y: 0.8 }, start: { x: -1234, y: 5678 } }

type JointTest = (distance: number, height: number) => boolean

const positiveFraction = (value: number): number => value - Math.floor(value)

/**
 * Asks whether a point of a wall face is on a joint as the texture sampler does. The bottom row of
 * the raster lies at v = 0 and v falls as the wall rises, so the point of the repeat cell is the
 * positive fractional part of each coordinate times the cell.
 */
function jointsOn({ entry, treatment }: LaidBond, face: Face = FRONT): JointTest {
  const motif = drawnMotif(entry, treatment)
  const tiling = { tileSize: patternTiling(motif, treatment.scale), rotationDeg: 0 }
  const { cell, lineTest } = patternShape(motif)
  const isLine = lineTest({ width: 0, height: 0 })
  const { outwardNormal, start } = face
  return (distance, height) => {
    const plan = {
      x: start.x - outwardNormal.y * distance,
      y: start.y + outwardNormal.x * distance,
    }
    const { u, v } = wallFaceUv({ plan, height }, outwardNormal, tiling)
    return isLine(positiveFraction(u) * cell.width, positiveFraction(v) * cell.height)
  }
}

/** Sample distances along a wall, from 0 to 3000 mm in steps of 7. */
const DISTANCES = Array.from({ length: 429 }, (_, index) => index * 7)

const alongTheWall = (isJoint: JointTest, height: number): boolean[] =>
  DISTANCES.map((distance) => isJoint(distance, height))

const isBedJoint = (isJoint: JointTest, height: number): boolean =>
  alongTheWall(isJoint, height).every(Boolean)

const EDGE = 0.1

/** The bed joint fills `joint` millimeters just below `top`, and no more. */
function expectBedJointBelow(isJoint: JointTest, top: number, joint: number): void {
  const inside = [top - joint + EDGE, top - EDGE]
  const outside = [top - joint - EDGE, top + EDGE]
  expect(inside.map((height) => isBedJoint(isJoint, height))).toEqual([true, true])
  expect(outside.map((height) => isBedJoint(isJoint, height))).toEqual([false, false])
}

const FINE_STEP = 0.1
const FINE_SAMPLES = 15000

/** The distances of the centers of the vertical joints that lie whole within 1500 mm. */
function verticalJoints(isJoint: JointTest, height: number): number[] {
  const hits = Array.from({ length: FINE_SAMPLES }, (_, i) => isJoint(i * FINE_STEP, height))
  const edges = hits.flatMap((hit, i) =>
    i > 0 && hit !== hits[i - 1] ? [{ at: i * FINE_STEP, opens: hit }] : [],
  )
  return edges.flatMap(({ at, opens }, i) => {
    const next = edges[i + 1]
    return opens && next !== undefined ? [(at + next.at) / 2] : []
  })
}

function expectJointsApart(joints: readonly number[], apart: number): void {
  expect(joints.length).toBeGreaterThan(3)
  joints.slice(1).forEach((joint, i) => expect(joint - joints[i]!).toBeCloseTo(apart, 0))
}

const COURSE = 67.7
/** A height within the brick of course `index`, where only vertical joints are. */
const inCourse = (index: number): number => index * COURSE + 30

// BIA Technical Note 30 for the bonds, and BIA Technical Note 10, Table 1, for the modular brick.
describe('the bed joints of a brick bond on a wall', () => {
  const flemish = bond('brick-flemish-bond')

  it.each([1, 2, 18, 40])('lie below course %i above the world datum', (course) => {
    const isJoint = jointsOn(flemish)

    expect(isBedJoint(isJoint, course * COURSE - 5)).toBe(true)
    expect(alongTheWall(isJoint, inCourse(course))).toContain(true)
    expect(alongTheWall(isJoint, inCourse(course))).toContain(false)
  })

  it.each([
    ['the other way', EAST],
    ['at a slant', SLANTED],
  ])('are at the same heights on a face that looks %s', (_, face) => {
    const isJoint = jointsOn(flemish, face)

    for (const course of [1, 2, 18, 40]) {
      expect(isBedJoint(isJoint, course * COURSE - 5)).toBe(true)
      expect(isBedJoint(isJoint, inCourse(course))).toBe(false)
    }
  })

  it('go on from one story to the next, and do not start again at its floor', () => {
    const upperFloor = 2743
    const isJoint = jointsOn(flemish)

    for (const course of [41, 42, 60]) {
      expect(isBedJoint(isJoint, course * COURSE - 5)).toBe(true)
      expect(isBedJoint(isJoint, inCourse(course))).toBe(false)
    }
    expect(isBedJoint(isJoint, upperFloor + COURSE - 5)).toBe(false)
  })

  it('follow the stored course height and keep their own height', () => {
    const isJoint = jointsOn(atCourseHeight(flemish, 76.2))

    for (const course of [1, 2, 18]) expectBedJointBelow(isJoint, course * 76.2, 9.5)
  })

  // F. E. Kidder (1898), sections 230 and 235, for the pressed face brick.
  it('are as thin and as close as those of the stored brick', () => {
    const isJoint = jointsOn(bond('brick-flemish-bond', 'us-face-1900'))

    for (const course of [1, 2, 18]) expectBedJointBelow(isJoint, course * 65.1, 4.8)
  })
})

describe('the vertical joints of a brick bond on a wall', () => {
  // BIA Technical Note 10, Table 1, for the modular brick.
  it('stay where they were at another course height', () => {
    const flemish = bond('brick-flemish-bond')
    const low = jointsOn(flemish)
    const high = jointsOn(atCourseHeight(flemish, 76.2))

    for (const course of [0, 1]) {
      const stood = verticalJoints(low, inCourse(course))
      expect(stood.length).toBeGreaterThan(3)
      expect(verticalJoints(high, course * 76.2 + 30)).toEqual(stood)
    }
  })

  // BIA Technical Note 30: header courses at a regular interval in common bond.
  it('are a header apart in the header course of common bond, at the foot of each repeat', () => {
    const isJoint = jointsOn(bond('brick-common-bond'))

    for (const height of [5, 55, inCourse(7)]) {
      expectJointsApart(verticalJoints(isJoint, height), 101.6)
    }
    for (const course of [1, 2, 3, 4, 5, 6]) {
      expectJointsApart(verticalJoints(isJoint, inCourse(course)), 203.2)
    }
  })

  // BIA Technical Note 30, Figure 3, and BIA Technical Note 10, Table 1, for the Norman brick.
  it('go to and fro by a third of a brick up a wall in one-third running bond', () => {
    const isJoint = jointsOn(bond('brick-one-third-running-bond', 'norman'))
    const courses = [0, 1, 2, 3, 4, 5].map((course) => verticalJoints(isJoint, inCourse(course)))

    courses.forEach((joints) => expectJointsApart(joints, 304.8))
    courses.slice(2).forEach((joints, below) => expect(joints).toEqual(courses[below]))
    const [up, back] = [0, 1].map((i) => {
      const moved = courses[i + 1]![0]! - courses[i]![0]!
      return positiveFraction(moved / 304.8) * 304.8
    })
    expect(Math.min(up!, back!)).toBeCloseTo(101.6, 0)
    expect(Math.max(up!, back!)).toBeCloseTo(203.2, 0)
  })

  // BIA Technical Note 30 for the Flemish bond: its repeat is a stretcher and a header long.
  it('run on along walls in line, a whole repeat apart', () => {
    const isJoint = jointsOn(bond('brick-flemish-bond'), { ...FRONT, start: { x: 0, y: 500 } })
    const sevenRepeats = 7 * 304.8
    // Off the round millimeters, so that no sample falls on the edge of a joint.
    const grid = Array.from({ length: 101 }, (_, i) => i * 3 + 0.03)
    const answersFrom = (offset: number) =>
      grid.map((height) => grid.map((distance) => isJoint(offset + distance, height)))

    expect(answersFrom(sevenRepeats)).toEqual(answersFrom(0))
    expect(answersFrom(0).flat()).toContain(true)
    expect(answersFrom(0).flat()).toContain(false)
  })
})
