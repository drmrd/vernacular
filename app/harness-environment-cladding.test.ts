import { describe, expect, it } from 'vitest'
import {
  DEFAULT_CHIMNEY_HEIGHT_ABOVE_ROOF_MM,
  pathStart,
  rawWallId,
  type CameraPose,
  type ChimneySceneNode,
  type Point,
  type WallSceneNode,
} from '../core'
import { HARNESS_FIXTURES } from '../bridge/react/harness-fixtures'
import { harnessEnvironmentState, resolveHarnessScene } from './harness-environment'

function imageTexturesWall(id: string): WallSceneNode {
  const wall = HARNESS_FIXTURES['image-textures'].walls.find((node) => rawWallId(node) === id)
  if (wall === undefined) throw new Error(`the image-textures room has no "${id}" wall`)
  return wall
}

const south = imageTexturesWall('south')
const east = imageTexturesWall('east')

// Outer faces of the south and east walls of the image-textures room, in world millimeters.
const SOUTH_FACE_Z = -pathStart(south.path).y + south.thickness / 2
const EAST_FACE_X = pathStart(east.path).x + east.thickness / 2

// The part of the south face clear of the door, the corners, the ground, and the top of the wall.
const CLEAR_X = [2100, 5900] as const
const CLEAR_HEIGHT = [300, 2100] as const

const VERTICAL_FOV_DEGREES = 75
const FRAME_ASPECT = 4 / 3

interface PlanXZ {
  x: number
  z: number
}

function poseOf(name: string): CameraPose {
  const pose = harnessEnvironmentState(name)?.cameraPose
  if (pose === undefined) throw new Error(`the harness has no camera for the state "${name}"`)
  return pose
}

function frameHeightAt(distance: number): number {
  return 2 * distance * Math.tan((VERTICAL_FOV_DEGREES * Math.PI) / 360)
}

/** The bearing from one point to another in the world's horizontal plane, from +x toward +z. */
function bearingDegrees(from: PlanXZ, to: PlanXZ): number {
  return (Math.atan2(to.z - from.z, to.x - from.x) * 180) / Math.PI
}

function distanceBetween({ position, target }: CameraPose): number {
  return Math.hypot(target.x - position.x, target.y - position.y, target.z - position.z)
}

describe.each([
  ['cladding-close', 'image-textures-exterior-close', 'image-textures'],
  ['cladding-corner', 'image-textures-exterior-close', 'image-textures'],
  ['chimney-courses-close', 'chimney-breasts-interior', 'chimney-roof'],
])('harnessEnvironmentState %s', (name, reference, scene) => {
  it(`shows the ${scene} scene in realistic light at the site and instant of ${reference}`, () => {
    const state = harnessEnvironmentState(name)
    const referenceState = harnessEnvironmentState(reference)

    expect(state?.scene).toBe(scene)
    expect(state?.realistic).toBe(true)
    expect(state?.site).toEqual(referenceState?.site)
    expect(state?.observedAt).toEqual(referenceState?.observedAt)
    expect(resolveHarnessScene(name)).toBe(scene)
  })
})

describe('the camera of cladding-close', () => {
  it('stands outside the south wall and looks square at it', () => {
    const { position, target } = poseOf('cladding-close')

    expect(position.z).toBeGreaterThan(SOUTH_FACE_Z)
    expect(target.x).toBe(position.x)
    expect(target.y).toBe(position.y)
    expect(target.z).toBeLessThan(position.z)
  })

  it('is near enough that ten brick courses or so fill the frame', () => {
    const { position } = poseOf('cladding-close')
    const frameHeight = frameHeightAt(position.z - SOUTH_FACE_Z)

    expect(frameHeight).toBeGreaterThanOrEqual(700)
    expect(frameHeight).toBeLessThanOrEqual(900)
  })

  it('frames plain wall, clear of the door, the corners, the ground, and the top', () => {
    const { position } = poseOf('cladding-close')
    const halfHeight = frameHeightAt(position.z - SOUTH_FACE_Z) / 2
    const halfWidth = halfHeight * FRAME_ASPECT

    expect(position.x - halfWidth).toBeGreaterThanOrEqual(CLEAR_X[0])
    expect(position.x + halfWidth).toBeLessThanOrEqual(CLEAR_X[1])
    expect(position.y - halfHeight).toBeGreaterThanOrEqual(CLEAR_HEIGHT[0])
    expect(position.y + halfHeight).toBeLessThanOrEqual(CLEAR_HEIGHT[1])
  })
})

describe('the camera of cladding-corner', () => {
  const corner = { x: EAST_FACE_X, z: SOUTH_FACE_Z }

  it('looks at the vertical edge of the south-east corner of the house', () => {
    const { target } = poseOf('cladding-corner')
    const wallHeight = HARNESS_FIXTURES['image-textures'].rooms[0]?.ceilingHeight ?? 0

    expect(Math.hypot(target.x - corner.x, target.z - corner.z)).toBeLessThanOrEqual(1)
    expect(target.y).toBeGreaterThan(0)
    expect(target.y).toBeLessThan(wallHeight)
  })

  it('stands outside both walls, near the diagonal of the corner, so both faces show', () => {
    const pose = poseOf('cladding-corner')

    expect(pose.position.x).toBeGreaterThan(EAST_FACE_X)
    expect(pose.position.z).toBeGreaterThan(SOUTH_FACE_Z)
    expect(Math.abs(bearingDegrees(corner, pose.position) - 45)).toBeLessThanOrEqual(15)
    expect(distanceBetween(pose)).toBeGreaterThanOrEqual(600)
    expect(distanceBetween(pose)).toBeLessThanOrEqual(1000)
  })
})

function theStack(): ChimneySceneNode {
  const nodes = (HARNESS_FIXTURES['chimney-roof'].elements.chimney ?? []) as ChimneySceneNode[]
  const [node, ...others] = nodes
  if (node === undefined || others.length > 0) throw new Error('expected one stack node')
  return node
}

/** The world heights of the foot and the top of the stack, whose own are above its floor. */
function stackHeights(): { bottom: number; top: number } {
  const { bottom, top } = theStack()
  const [floor, ...others] = HARNESS_FIXTURES['chimney-roof'].nodes
  if (floor === undefined || others.length > 0) throw new Error('expected one floor node')
  return { bottom: floor.elevation + bottom, top: floor.elevation + top }
}

// Under planToWorld a plan point (x, y) is world (x, z = -y).
const worldOf = ({ x, y }: Point): PlanXZ => ({ x, z: -y })

/** The corner of the stack that stands furthest toward the given plan diagonal. */
function stackCorner(towardX: 1 | -1, towardY: 1 | -1): PlanXZ {
  const reach = (point: Point): number => towardX * point.x + towardY * point.y
  return worldOf(
    theStack().corners.reduce((best, next) => (reach(next) > reach(best) ? next : best)),
  )
}

describe('the camera of chimney-courses-close', () => {
  const southEast = (): PlanXZ => stackCorner(1, -1)

  it('looks at the vertical edge of the south-east corner of the stack', () => {
    const { target } = poseOf('chimney-courses-close')
    const edge = southEast()

    expect(Math.hypot(target.x - edge.x, target.z - edge.z)).toBeLessThanOrEqual(1)
    expect(target.y).toBeGreaterThan(stackHeights().bottom)
  })

  it('stands outside the stack on the diagonal of that corner, near enough to tell its courses', () => {
    const pose = poseOf('chimney-courses-close')
    const edge = southEast()

    expect(pose.position.x).toBeGreaterThan(edge.x)
    expect(pose.position.z).toBeGreaterThan(edge.z)
    expect(Math.abs(bearingDegrees(edge, pose.position) - 45)).toBeLessThanOrEqual(1)
    expect(distanceBetween(pose)).toBeLessThanOrEqual(1050)
  })

  it('stands above the roof and below the top of the stack, with the cap in the frame', () => {
    const pose = poseOf('chimney-courses-close')
    const { top } = stackHeights()

    expect(pose.position.y).toBeLessThan(top)
    expect(pose.position.y).toBeGreaterThan(top - DEFAULT_CHIMNEY_HEIGHT_ABOVE_ROOF_MM)
    expect(top).toBeGreaterThan(pose.target.y)
    expect(top - pose.target.y).toBeLessThan(0.6 * distanceBetween(pose))
  })

  it('holds both faces of the corner in the frame', () => {
    const { position, target } = poseOf('chimney-courses-close')
    const sight = bearingDegrees(position, target)

    for (const farCorner of [stackCorner(-1, -1), stackCorner(1, 1)]) {
      expect(Math.abs(bearingDegrees(position, farCorner) - sight)).toBeLessThanOrEqual(30)
    }
  })
})
