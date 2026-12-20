import { describe, expect, it } from 'vitest'
import type { Point, RoomSceneNode } from '../core'
import { HARNESS_FIXTURES } from '../bridge/react/harness-fixtures'
import {
  HARNESS_GEOMETRY_SCENE_KEYS,
  harnessEnvironmentState,
  resolveHarnessScene,
} from './harness-environment'

const SCENE = 'chimney-breasts'
const INTERIOR = 'chimney-breasts-interior'
const STACK_SIDE_MM = 610
const CENTER_STACK_Y_MM = 2000
const CENTER_STACK: Point = { x: 3000, y: CENTER_STACK_Y_MM }
const FLUSH_STACK: Point = { x: 3000, y: 3638 }
/** Well inside the half width of the view of the 4 by 3 capture. */
const HALF_VIEW_RAD = (30 * Math.PI) / 180

function theRoom(): RoomSceneNode {
  const scenes = HARNESS_FIXTURES as Record<string, { rooms: RoomSceneNode[] } | undefined>
  const room = scenes[SCENE]?.rooms[0]
  if (room === undefined) throw new Error('the harness has no chimney-breasts scene')
  return room
}

// Under planToWorld a plan point (x, y) at height h is world (x, h, -y).
function planOf(world: { x: number; z: number }): Point {
  return { x: world.x, y: -world.z }
}

/** The least and greatest bearing of the corners of a stack from the eye, relative to the line of sight. */
function bearingsOf(stack: Point, eye: Point, aim: Point): [number, number] {
  const half = STACK_SIDE_MM / 2
  const sight = Math.atan2(aim.y - eye.y, aim.x - eye.x)
  const bearings = [-half, half].flatMap((dx) =>
    [-half, half].map((dy) => Math.atan2(stack.y + dy - eye.y, stack.x + dx - eye.x) - sight),
  )
  return [Math.min(...bearings), Math.max(...bearings)]
}

describe('the chimney-breasts scene of the harness', () => {
  it('is one of the geometry scenes, so the scene parameter names it directly', () => {
    expect((HARNESS_GEOMETRY_SCENE_KEYS as readonly string[]).includes(SCENE)).toBe(true)
    expect(resolveHarnessScene(SCENE)).toBe(SCENE)
  })
})

describe('harnessEnvironmentState chimney-breasts-interior', () => {
  const state = harnessEnvironmentState(INTERIOR)

  it('pairs with the chimney-breasts scene at the site and instant of the raised-furniture state', () => {
    const reference = harnessEnvironmentState('raised-furniture')

    expect(state?.scene).toBe(SCENE)
    expect(state?.realistic).toBe(true)
    expect(state?.site).toEqual(reference?.site)
    expect(state?.observedAt).toEqual(reference?.observedAt)
    expect(resolveHarnessScene(INTERIOR)).toBe(SCENE)
  })

  it('stands the camera inside the clear outline of the room, below its ceiling', () => {
    const position = state?.cameraPose?.position
    const room = theRoom()
    const xs = room.clearPolygon.map((corner) => corner.x)
    const ys = room.clearPolygon.map((corner) => corner.y)

    expect(position).toBeDefined()
    const plan = planOf(position as NonNullable<typeof position>)
    expect(plan.x).toBeGreaterThan(Math.min(...xs))
    expect(plan.x).toBeLessThan(Math.max(...xs))
    expect(plan.y).toBeGreaterThan(Math.min(...ys))
    expect(plan.y).toBeLessThan(Math.max(...ys))
    expect(position?.y).toBeGreaterThan(0)
    expect(position?.y).toBeLessThan(room.ceilingHeight as number)
  })

  it('stands south of both stacks and looks north, toward them and the wall they touch', () => {
    const pose = state?.cameraPose

    expect(pose).toBeDefined()
    const { position, target } = pose as NonNullable<typeof pose>

    expect(planOf(position).y).toBeLessThan(CENTER_STACK_Y_MM - STACK_SIDE_MM / 2)
    expect(planOf(target).y - planOf(position).y).toBeGreaterThan(
      Math.abs(planOf(target).x - planOf(position).x),
    )
  })

  it('shows the whole width of both stacks side by side, so neither hides the other', () => {
    const pose = state?.cameraPose

    expect(pose).toBeDefined()
    const { position, target } = pose as NonNullable<typeof pose>
    const center = bearingsOf(CENTER_STACK, planOf(position), planOf(target))
    const flush = bearingsOf(FLUSH_STACK, planOf(position), planOf(target))

    expect(center[1]).toBeLessThan(flush[0])
    expect(center[0]).toBeGreaterThan(-HALF_VIEW_RAD)
    expect(flush[1]).toBeLessThan(HALF_VIEW_RAD)
  })
})
