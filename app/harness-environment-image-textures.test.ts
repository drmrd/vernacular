import { describe, it, expect } from 'vitest'
import {
  builtinFloorPatterns,
  getEntry,
  motifUnitSize,
  patternTiling,
  type CameraPose,
} from '../core'
import { harnessEnvironmentState, resolveHarnessScene } from './harness-environment'
import { HARNESS_FIXTURES } from '../bridge/react/harness-fixtures'

// The image-textures room's clear interior and ceiling height, read from the fixture itself.
// Under planToWorld a plan point (x, y) at height h is world (x, h, -y), so plan y bounds map
// to negated world z bounds.
function imageTexturesClearInteriorWorld(): {
  x: [number, number]
  y: [number, number]
  z: [number, number]
} {
  const room = HARNESS_FIXTURES['image-textures'].rooms[0]
  expect(room).toBeDefined()
  const { clearPolygon, ceilingHeight } = room as NonNullable<typeof room>
  expect(ceilingHeight).toBeDefined()
  const xs = clearPolygon.map((corner) => corner.x)
  const ys = clearPolygon.map((corner) => corner.y)
  return {
    x: [Math.min(...xs), Math.max(...xs)],
    y: [0, ceilingHeight as number],
    z: [-Math.max(...ys), -Math.min(...ys)],
  }
}

function expectInsideClearInterior(point: { x: number; y: number; z: number }): void {
  const bounds = imageTexturesClearInteriorWorld()
  expect(point.x).toBeGreaterThan(bounds.x[0])
  expect(point.x).toBeLessThan(bounds.x[1])
  expect(point.y).toBeGreaterThan(bounds.y[0])
  expect(point.y).toBeLessThan(bounds.y[1])
  expect(point.z).toBeGreaterThan(bounds.z[0])
  expect(point.z).toBeLessThan(bounds.z[1])
}

describe('harnessEnvironmentState image-textures-interior', () => {
  it('pairs image-textures-interior with the image-textures fixture at the raised-furniture site and instant', () => {
    const raisedFurniture = harnessEnvironmentState('raised-furniture')
    const interior = harnessEnvironmentState('image-textures-interior')

    expect(raisedFurniture).toBeDefined()
    expect(interior).toBeDefined()
    expect(interior?.scene).toBe('image-textures')
    expect(interior?.site).toEqual(raisedFurniture?.site)
    expect(interior?.observedAt).toEqual(raisedFurniture?.observedAt)
    expect(interior?.realistic).toBe(true)
    expect(resolveHarnessScene('image-textures-interior')).toBe('image-textures')
  })

  it('places the image-textures-interior camera inside the room looking along a non-vertical direction', () => {
    const pose = harnessEnvironmentState('image-textures-interior')?.cameraPose
    expect(pose).toBeDefined()
    const { position, target } = pose as NonNullable<typeof pose>

    expectInsideClearInterior(position)
    expectInsideClearInterior(target)
    expect(Math.hypot(target.x - position.x, target.z - position.z)).toBeGreaterThan(0)
  })
})

// The harness frame is 240 px high under the camera's 75 degree vertical field of view.
const FRAME_HEIGHT_PX = 240
const VERTICAL_FOV_DEGREES = 75
const BRICK_COURSE_MM = 300
const MIN_COURSE_PX = 8

describe('harnessEnvironmentState image-textures-exterior-close', () => {
  it('pairs image-textures-exterior-close with the image-textures fixture at the interior state site and instant', () => {
    const interior = harnessEnvironmentState('image-textures-interior')
    const close = harnessEnvironmentState('image-textures-exterior-close')

    expect(close?.scene).toBe('image-textures')
    expect(close?.site).toEqual(interior?.site)
    expect(close?.observedAt).toEqual(interior?.observedAt)
    expect(resolveHarnessScene('image-textures-exterior-close')).toBe('image-textures')
  })

  it('looks level at the south exterior face from near enough that one brick course spans at least 8 px', () => {
    const pose = harnessEnvironmentState('image-textures-exterior-close')?.cameraPose
    expect(pose).toBeDefined()
    const { position, target } = pose as NonNullable<typeof pose>
    const interior = imageTexturesClearInteriorWorld()

    // South of the room (world z above the south wall) and looking north, level.
    expect(position.z).toBeGreaterThan(interior.z[1])
    expect(target.z).toBeLessThan(position.z)
    expect(target.y).toBe(position.y)
    const distance = position.z - interior.z[1]
    const frameSpanMm = 2 * distance * Math.tan((VERTICAL_FOV_DEGREES * Math.PI) / 360)
    expect((BRICK_COURSE_MM / frameSpanMm) * FRAME_HEIGHT_PX).toBeGreaterThanOrEqual(MIN_COURSE_PX)
  })
})

const MAX_FLOOR_VIEW_HEIGHT_MM = 200
const MAX_SIDEWAYS_SHARE = 0.25

function floorPatternClosePose(): CameraPose {
  const pose = harnessEnvironmentState('floor-pattern-close')?.cameraPose
  expect(pose).toBeDefined()
  return pose as CameraPose
}

function woodStripCourses() {
  const motif = getEntry(builtinFloorPatterns, 'wood-strip')?.motif
  if (motif?.kind !== 'courses') throw new Error('the wood strip floor is not laid in courses')
  return motif
}

describe('harnessEnvironmentState floor-pattern-close', () => {
  it('pairs floor-pattern-close with the image-textures fixture at the interior state site and instant', () => {
    const interior = harnessEnvironmentState('image-textures-interior')
    const close = harnessEnvironmentState('floor-pattern-close')

    expect(close?.scene).toBe('image-textures')
    expect(close?.site).toEqual(interior?.site)
    expect(close?.observedAt).toEqual(interior?.observedAt)
    expect(close?.realistic).toBe(true)
    expect(resolveHarnessScene('floor-pattern-close')).toBe('image-textures')
  })

  it('stands inside the room at most 200 mm above the floor, looking at a point of the floor there', () => {
    const { position, target } = floorPatternClosePose()
    const room = imageTexturesClearInteriorWorld()

    expectInsideClearInterior(position)
    expect(position.y).toBeLessThanOrEqual(MAX_FLOOR_VIEW_HEIGHT_MM)
    expect(target.y).toBe(room.y[0])
    expect(target.x).toBeGreaterThan(room.x[0])
    expect(target.x).toBeLessThan(room.x[1])
    expect(target.z).toBeGreaterThan(room.z[0])
    expect(target.z).toBeLessThan(room.z[1])
  })

  it('looks steeply down at the floor without looking exactly vertically', () => {
    const { position, target } = floorPatternClosePose()
    const sideways = Math.hypot(target.x - position.x, target.z - position.z)

    expect(sideways).toBeGreaterThan(0)
    expect(sideways).toBeLessThanOrEqual((position.y - target.y) * MAX_SIDEWAYS_SHARE)
  })

  it('frames an end joint of the wood strip floor and at least one repeat of its courses', () => {
    const { position, target, near, far } = floorPatternClosePose()
    const motif = woodStripCourses()
    const distance = Math.hypot(target.x - position.x, target.y - position.y, target.z - position.z)
    const frameHeightMm = 2 * distance * Math.tan((VERTICAL_FOV_DEGREES * Math.PI) / 360)

    // The floor texture starts at the plan origin, so a course has end joints every unit width.
    expect(target.x % motif.unitWidth).toBe(0)
    expect(frameHeightMm).toBeGreaterThanOrEqual(patternTiling(motif, motifUnitSize(motif)).height)
    expect(near).toBeLessThan(distance)
    expect(far).toBeGreaterThan(distance)
  })
})
