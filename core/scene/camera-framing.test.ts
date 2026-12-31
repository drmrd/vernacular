import { describe, it, expect } from 'vitest'
import type { Bounds3, Vector3 } from './vector3'
import {
  frameSceneCamera,
  withDepthRangeOf,
  sceneDepthRange,
  cameraDepthRange,
  DEFAULT_CAMERA_POSE,
  type CameraPose,
} from './camera-framing'
import { cameraPresetPose } from './camera-presets'

const houseBounds: Bounds3 = {
  min: { x: 0, y: 0, z: 0 },
  max: { x: 10000, y: 2700, z: 8000 },
}

const FOV_RADIANS = (75 * Math.PI) / 180
const WIDE_ASPECT = 2.0
const NARROW_ASPECT = 0.4
const ANGLE_TOLERANCE = 1e-6
const FILL_FRACTION = 0.8

function angularRadiusOf(pose: CameraPose, bounds: Bounds3): number {
  const sizeX = bounds.max.x - bounds.min.x
  const sizeY = bounds.max.y - bounds.min.y
  const sizeZ = bounds.max.z - bounds.min.z
  const radius = Math.hypot(sizeX, sizeY, sizeZ) / 2
  const distance = distanceFromTarget(pose)
  return Math.asin(radius / distance)
}

function distanceFromTarget(pose: CameraPose): number {
  return Math.hypot(
    pose.position.x - pose.target.x,
    pose.position.y - pose.target.y,
    pose.position.z - pose.target.z,
  )
}

function halfHorizontalAngle(fovRadians: number, aspect: number): number {
  return Math.atan(Math.tan(fovRadians / 2) * aspect)
}

describe('frameSceneCamera', () => {
  it('targets the center of the bounds', () => {
    const pose = frameSceneCamera(houseBounds)
    expect(pose.target).toEqual({ x: 5000, y: 1350, z: 4000 })
  })

  it('derives near and far from the bounds diagonal so thin geometry does not z-fight', () => {
    const pose = frameSceneCamera(houseBounds)
    const diagonal = Math.hypot(10000, 2700, 8000)
    expect(pose.near).toBeGreaterThan(0)
    expect(pose.near).toBeLessThan(diagonal)
    expect(pose.far).toBeGreaterThan(diagonal)
    expect(pose.far / pose.near).toBeGreaterThan(100)
  })

  it('positions the camera away from the target so the bounds are in view', () => {
    const pose = frameSceneCamera(houseBounds)
    const dx = pose.position.x - pose.target.x
    const dy = pose.position.y - pose.target.y
    const dz = pose.position.z - pose.target.z
    expect(Math.hypot(dx, dy, dz)).toBeGreaterThan(Math.hypot(10000, 2700, 8000) / 2)
    expect(pose.position.y).toBeGreaterThan(pose.target.y)
  })

  it('returns the fixed default pose for an empty scene (null bounds), never NaN', () => {
    expect(frameSceneCamera(null)).toEqual(DEFAULT_CAMERA_POSE)
  })

  it('returns the fixed default pose for degenerate (zero-size) bounds', () => {
    const pose = frameSceneCamera({ min: { x: 1, y: 1, z: 1 }, max: { x: 1, y: 1, z: 1 } })
    expect(pose).toEqual(DEFAULT_CAMERA_POSE)
    expect(Number.isNaN(pose.near)).toBe(false)
  })
})

describe('frameSceneCamera with a viewport', () => {
  it('fits the bounding sphere inside both frustum half-angles for a wide aspect', () => {
    const pose = frameSceneCamera(houseBounds, { aspect: WIDE_ASPECT, fovRadians: FOV_RADIANS })
    const angularRadius = angularRadiusOf(pose, houseBounds)
    const halfV = FOV_RADIANS / 2
    const halfH = halfHorizontalAngle(FOV_RADIANS, WIDE_ASPECT)
    expect(angularRadius).toBeLessThanOrEqual(halfV + ANGLE_TOLERANCE)
    expect(angularRadius).toBeLessThanOrEqual(halfH + ANGLE_TOLERANCE)
  })

  it('fits the bounding sphere inside both frustum half-angles for a narrow aspect', () => {
    const pose = frameSceneCamera(houseBounds, { aspect: NARROW_ASPECT, fovRadians: FOV_RADIANS })
    const angularRadius = angularRadiusOf(pose, houseBounds)
    const halfV = FOV_RADIANS / 2
    const halfH = halfHorizontalAngle(FOV_RADIANS, NARROW_ASPECT)
    expect(angularRadius).toBeLessThanOrEqual(halfV + ANGLE_TOLERANCE)
    expect(angularRadius).toBeLessThanOrEqual(halfH + ANGLE_TOLERANCE)
  })

  it('fills most of the limiting half-angle so the model is not tiny', () => {
    const pose = frameSceneCamera(houseBounds, { aspect: WIDE_ASPECT, fovRadians: FOV_RADIANS })
    const angularRadius = angularRadiusOf(pose, houseBounds)
    const halfV = FOV_RADIANS / 2
    const halfH = halfHorizontalAngle(FOV_RADIANS, WIDE_ASPECT)
    expect(angularRadius).toBeGreaterThanOrEqual(Math.min(halfV, halfH) * FILL_FRACTION)
  })

  it('pushes the camera farther back for a narrower aspect than for a wide one', () => {
    const widePose = frameSceneCamera(houseBounds, {
      aspect: WIDE_ASPECT,
      fovRadians: FOV_RADIANS,
    })
    const narrowPose = frameSceneCamera(houseBounds, {
      aspect: NARROW_ASPECT,
      fovRadians: FOV_RADIANS,
    })
    expect(distanceFromTarget(narrowPose)).toBeGreaterThan(distanceFromTarget(widePose))
  })

  it('still targets the center of the bounds when a viewport is supplied', () => {
    const pose = frameSceneCamera(houseBounds, { aspect: WIDE_ASPECT, fovRadians: FOV_RADIANS })
    expect(pose.target).toEqual({ x: 5000, y: 1350, z: 4000 })
  })

  it('keeps valid near and far planes when a viewport is supplied', () => {
    const pose = frameSceneCamera(houseBounds, { aspect: WIDE_ASPECT, fovRadians: FOV_RADIANS })
    expect(pose.near).toBeGreaterThan(0)
    expect(pose.far).toBeGreaterThan(pose.near)
  })
})

describe('withDepthRangeOf', () => {
  const PRECISION = 5
  const UPPER: Bounds3 = {
    min: { x: 0, y: 3000, z: 0 },
    max: { x: 10000, y: 5700, z: 8000 },
  }
  const DRAWN: Bounds3 = {
    min: { x: 0, y: 0, z: 0 },
    max: { x: 10000, y: 5700, z: 8000 },
  }
  const DRAWN_NEAR = 140.174891
  const DRAWN_FAR = 56069.956305
  const UPPER_FAR = 52351.122242
  const POINT = 1000

  it('takes the near and far planes from the depth box', () => {
    const result = withDepthRangeOf(frameSceneCamera(UPPER), DRAWN)
    expect(result.near).toBeCloseTo(DRAWN_NEAR, PRECISION)
    expect(result.far).toBeCloseTo(DRAWN_FAR, PRECISION)
  })

  it('keeps the position, target, and up of the pose', () => {
    const pose = frameSceneCamera(UPPER)
    const result = withDepthRangeOf(pose, DRAWN)
    expect(result.position).toEqual(pose.position)
    expect(result.target).toEqual(pose.target)
    const topResult = withDepthRangeOf(cameraPresetPose('top', UPPER), DRAWN)
    expect(topResult.up).toEqual({ x: 0, y: 0, z: -1 })
  })

  it('leaves the pose unchanged for null depth bounds', () => {
    const pose = frameSceneCamera(UPPER)
    expect(withDepthRangeOf(pose, null)).toEqual(pose)
  })

  it('leaves the pose unchanged for zero-size depth bounds', () => {
    const pose = frameSceneCamera(UPPER)
    const point = { x: POINT, y: POINT, z: POINT }
    expect(withDepthRangeOf(pose, { min: point, max: point })).toEqual(pose)
  })

  it('does not change the input pose', () => {
    const pose = frameSceneCamera(UPPER)
    withDepthRangeOf(pose, DRAWN)
    expect(pose.far).toBeCloseTo(UPPER_FAR, PRECISION)
  })

  it('reaches past the depth box from a pose that stands far from it', () => {
    const position = { x: 5000, y: 2850, z: 104000 }
    const pose = { ...frameSceneCamera(UPPER), position }
    const halfDiagonal = Math.hypot(10000, 5700, 8000) / 2
    expect(withDepthRangeOf(pose, DRAWN).far).toBeCloseTo(100000 + halfDiagonal, PRECISION)
  })
})

/** A box with no height or width in one axis, so its diagonal is exactly `diagonal`. */
function boxWithDiagonal(diagonal: number): Bounds3 {
  return { min: { x: 0, y: 0, z: 0 }, max: { x: diagonal * 0.6, y: 0, z: diagonal * 0.8 } }
}

/** The point `offset` away from the center of `boxWithDiagonal(diagonal)`. */
function fromCenter(diagonal: number, offset: Vector3): Vector3 {
  return { x: diagonal * 0.3 + offset.x, y: offset.y, z: diagonal * 0.4 + offset.z }
}

describe('sceneDepthRange', () => {
  const STOP_DISTANCE = 250
  const EYE_FOV_RADIANS = (50 * Math.PI) / 180
  const LARGE_DIAGONAL = 40000
  const SMALL_DIAGONAL = 5000
  const eyeWithin = (diagonal: number, aspect: number, distance = STOP_DISTANCE) => ({
    position: fromCenter(diagonal, { x: 0, y: 0, z: 0 }),
    clearance: { distance, viewport: { aspect, fovRadians: EYE_FOV_RADIANS } },
  })

  it('gives the planes of the box diagonal when no clearance is asked for', () => {
    expect(sceneDepthRange(boxWithDiagonal(LARGE_DIAGONAL))).toEqual(
      cameraDepthRange(LARGE_DIAGONAL),
    )
  })

  it('has no planes for no box or a box with no size', () => {
    const point = { x: 1000, y: 1000, z: 1000 }
    const empty = { min: point, max: point }
    expect(sceneDepthRange(null)).toBeNull()
    expect(sceneDepthRange(empty)).toBeNull()
    expect(sceneDepthRange(null, eyeWithin(0, 2))).toBeNull()
    expect(sceneDepthRange(empty, eyeWithin(0, 2))).toBeNull()
  })

  it('brings the near plane of a large model inside the clearance and keeps its far plane', () => {
    const range = sceneDepthRange(boxWithDiagonal(LARGE_DIAGONAL), eyeWithin(LARGE_DIAGONAL, 2))
    expect(range?.near).toBeCloseTo(155.7, 1)
    expect(range?.far).toBe(160000)
  })

  it('keeps the near plane of a small model, which is already inside the clearance', () => {
    const range = sceneDepthRange(boxWithDiagonal(SMALL_DIAGONAL), eyeWithin(SMALL_DIAGONAL, 2))
    expect(range).toEqual(cameraDepthRange(SMALL_DIAGONAL))
  })

  it.each([0.5, 1, 2, 3])(
    'keeps the corner of the near plane closer than the clearance at aspect %s',
    (aspect) => {
      const range = sceneDepthRange(
        boxWithDiagonal(LARGE_DIAGONAL),
        eyeWithin(LARGE_DIAGONAL, aspect),
      )
      const halfHeight = Math.tan(EYE_FOV_RADIANS / 2)
      const cornerPerNear = Math.hypot(1, halfHeight, halfHeight * aspect)
      expect((range?.near ?? Number.NaN) * cornerPerNear).toBeLessThan(STOP_DISTANCE)
    },
  )

  // Half of an open leaf, 22 mm, stands past the jamb, and a step may end 1 mm too close.
  it.each([0.5, 1, 2, 3])(
    'does not cut open a door leaf that stands into the doorway, at aspect %s',
    (aspect) => {
      const range = sceneDepthRange(
        boxWithDiagonal(LARGE_DIAGONAL),
        eyeWithin(LARGE_DIAGONAL, aspect, 200),
      )
      const halfHeight = Math.tan(EYE_FOV_RADIANS / 2)
      const cornerPerNear = Math.hypot(1, halfHeight, halfHeight * aspect)
      expect((range?.near ?? Number.NaN) * cornerPerNear).toBeCloseTo(200 - 25, 6)
    },
  )

  it('puts the near plane 121.1 mm from an eye that comes within 200 mm of a wall', () => {
    const range = sceneDepthRange(
      boxWithDiagonal(LARGE_DIAGONAL),
      eyeWithin(LARGE_DIAGONAL, 2, 200),
    )
    expect(range?.near).toBeCloseTo(121.1, 1)
  })
})

describe('sceneDepthRange from where the eye stands', () => {
  const DIAGONAL = 10000
  const rangeFrom = (offset: Vector3) =>
    sceneDepthRange(boxWithDiagonal(DIAGONAL), { position: fromCenter(DIAGONAL, offset) })

  it('reaches past the far side of the box for an eye farther off than four diagonals', () => {
    const range = rangeFrom({ x: 20000, y: 30000, z: 60000 })
    expect(range?.far).toBeCloseTo(70000 + DIAGONAL / 2)
    expect(range?.near).toBe(cameraDepthRange(DIAGONAL).near)
  })

  it('keeps the far plane at four diagonals for an eye close by', () => {
    expect(rangeFrom({ x: 18000, y: 0, z: 24000 })).toEqual(cameraDepthRange(DIAGONAL))
  })

  it('reaches as far for a distant eye that also has a clearance', () => {
    const range = sceneDepthRange(boxWithDiagonal(DIAGONAL), {
      position: fromCenter(DIAGONAL, { x: 20000, y: 30000, z: 60000 }),
      clearance: { distance: 50, viewport: { aspect: 2, fovRadians: (50 * Math.PI) / 180 } },
    })

    expect(range?.far).toBeCloseTo(70000 + DIAGONAL / 2)
    expect(range?.near).toBeLessThan(cameraDepthRange(DIAGONAL).near)
  })
})
