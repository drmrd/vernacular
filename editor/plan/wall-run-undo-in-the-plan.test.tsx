import { act, cleanup } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import {
  createWall,
  deriveFloorPlanGeometry,
  roomTarget,
  setRoomName,
  type Project,
  type Wall,
} from '../../core'
import {
  announcementRegion,
  hostWall,
  mountPlan,
  NEWER_CHANGE,
  point,
  press,
} from './plan-view-wall-test-support'

const ROOM_WIDTH_MM = 3000
const ROOM_HALF_DEPTH_MM = 1500
const WALL_LENGTH_MM = 1000
// Where the wall of `hostWall` ends; it starts at zero.
const HOST_END_MM = 150
const ALREADY_THERE = 'This wall was already there.'
const UNDO = { ctrlKey: true }

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function mountOn(walls: Wall[]) {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  return mountPlan(walls)
}

function xSpans(plan: ReturnType<typeof mountOn>): number[][] {
  return plan.walls().map((wall) => [Math.round(wall.start.x), Math.round(wall.end.x)])
}

/** The notice a sighted user reads along the top of the plan. */
function planNotice(): Element | null {
  return document.querySelector('.plan-overlay__refusal')
}

/** A run of one wall whose Backspace was refused, so the plan says why. */
function mountAfterRefusedBackspace() {
  const plan = mountOn([])
  for (const corner of [0, 1]) plan.clickAt(corner * WALL_LENGTH_MM)
  plan.removeUpperFloor()
  press('Backspace')
  expect(planNotice()).toHaveTextContent(NEWER_CHANGE)
  return plan
}

function roomsOf(project: Readonly<Project>) {
  const [ground] = project.floors
  return deriveFloorPlanGeometry(ground!, { records: project.roomRecords }).rooms
}

/** A closed room that a wall along the line the pointer clicks on would split. */
function roomWalls(): Wall[] {
  const corners = [
    point(0, -ROOM_HALF_DEPTH_MM),
    point(ROOM_WIDTH_MM, -ROOM_HALF_DEPTH_MM),
    point(ROOM_WIDTH_MM, ROOM_HALF_DEPTH_MM),
    point(0, ROOM_HALF_DEPTH_MM),
  ]
  return corners.map((start, index) =>
    createWall(start, corners[(index + 1) % corners.length]!, { id: `room-${index}` }),
  )
}

it('draws on from the corner beneath after the undo key took a wall away', () => {
  const plan = mountOn([])
  for (const corner of [0, 1, 2]) plan.clickAt(corner * WALL_LENGTH_MM)

  press('z', UNDO)
  plan.clickAt(3 * WALL_LENGTH_MM)

  expect(xSpans(plan)).toEqual([
    [0, WALL_LENGTH_MM],
    [WALL_LENGTH_MM, 3 * WALL_LENGTH_MM],
  ])
})

it('takes a split room back with Backspace, name included, and the undo key splits it again', () => {
  const plan = mountOn(roomWalls())
  const { session } = plan
  const target = roomTarget(roomsOf(session.getProject())[0]!)
  act(() => void session.dispatch(setRoomName(target, 'Pantry')))
  const before = structuredClone(session.getProject())
  plan.clickAt(0)
  plan.clickAt(ROOM_WIDTH_MM)
  const after = structuredClone(session.getProject())
  expect(roomsOf(after)).toHaveLength(2)

  press('Backspace')
  expect(session.getProject()).toStrictEqual(before)
  press('z', UNDO)

  expect(session.getProject()).toStrictEqual(after)
})

it('takes back a wall for each repeat of a held Backspace, and undo brings them back singly', () => {
  const plan = mountOn([])
  for (const corner of [0, 1, 2, 3]) plan.clickAt(corner * WALL_LENGTH_MM)

  press('Backspace')
  press('Backspace', { repeat: true })
  press('Backspace', { repeat: true })
  expect(plan.walls()).toHaveLength(0)

  for (const count of [1, 2, 3]) {
    press('z', UNDO)
    expect(plan.walls()).toHaveLength(count)
  }
})

it('says why Backspace takes no wall back while another change is newer', () => {
  const plan = mountOn([])
  for (const corner of [0, 1]) plan.clickAt(corner * WALL_LENGTH_MM)
  plan.removeUpperFloor()

  press('Backspace')

  expect(plan.walls()).toHaveLength(1)
  expect(announcementRegion()).toHaveTextContent(NEWER_CHANGE)
  expect.soft(planNotice()).toHaveTextContent(NEWER_CHANGE)
  const spoken = announcementRegion().firstElementChild
  press('Backspace')
  expect(announcementRegion().firstElementChild).not.toBe(spoken)
  expect(announcementRegion()).toHaveTextContent(NEWER_CHANGE)
})

it('stops saying why once a later Backspace takes the wall back', () => {
  const plan = mountOn([])
  for (const corner of [0, 1]) plan.clickAt(corner * WALL_LENGTH_MM)
  plan.removeUpperFloor()
  press('Backspace')
  expect(announcementRegion()).toHaveTextContent(NEWER_CHANGE)

  press('z', UNDO)
  press('Backspace')

  expect(plan.walls()).toHaveLength(0)
  expect(announcementRegion()).not.toHaveTextContent(NEWER_CHANGE)
  expect(planNotice()).toBeNull()
})

it('drops the reason from the plan when Escape ends the run', () => {
  const plan = mountOn([])
  for (const corner of [0, 1]) plan.clickAt(corner * WALL_LENGTH_MM)
  plan.removeUpperFloor()
  press('Backspace')
  expect(planNotice()).toHaveTextContent(NEWER_CHANGE)

  press('Escape')

  expect(planNotice()).toBeNull()
  expect(announcementRegion()).toHaveTextContent('Wall run cancelled')
})

it('drops the reason once the undo key takes the newer change back', () => {
  const plan = mountAfterRefusedBackspace()

  press('z', UNDO)

  expect(plan.walls()).toHaveLength(1)
  expect.soft(planNotice()).toBeNull()
  expect(announcementRegion()).not.toHaveTextContent(NEWER_CHANGE)
})

it('drops the reason when a click on the last corner ends the run', () => {
  const plan = mountAfterRefusedBackspace()

  plan.clickAt(WALL_LENGTH_MM)

  expect.soft(planNotice()).toBeNull()
  plan.clickAt(2 * WALL_LENGTH_MM)
  expect(plan.walls()).toHaveLength(1)
  expect(planNotice()).toBeNull()
})

it('drops the overlap note when Backspace takes back the corner that raised it', () => {
  const plan = mountOn([hostWall()])
  plan.clickAt(HOST_END_MM)
  plan.clickAt(0)
  expect(planNotice()).toHaveTextContent(ALREADY_THERE)

  press('Backspace')

  expect(planNotice()).toBeNull()
  expect(announcementRegion()).not.toHaveTextContent(ALREADY_THERE)
  plan.clickAt(WALL_LENGTH_MM)
  expect(xSpans(plan)).toEqual([
    [0, HOST_END_MM],
    [HOST_END_MM, WALL_LENGTH_MM],
  ])
})

it('keeps the overlap note when a double-click ends the run by pointer', () => {
  const plan = mountOn([hostWall()])
  plan.clickAt(HOST_END_MM)
  plan.clickAt(0)
  expect(planNotice()).toHaveTextContent(ALREADY_THERE)

  plan.clickAt(0)
  plan.doubleClickAt(0)

  expect(planNotice()).toHaveTextContent(ALREADY_THERE)
  plan.clickAt(WALL_LENGTH_MM)
  expect(xSpans(plan)).toEqual([[0, HOST_END_MM]])
})

it('names no newer change when Backspace takes a wall back or ends a run with no wall', () => {
  const plan = mountOn([])
  for (const corner of [0, 1]) plan.clickAt(corner * WALL_LENGTH_MM)

  press('Backspace')
  expect(plan.walls()).toHaveLength(0)
  expect(announcementRegion()).not.toHaveTextContent(NEWER_CHANGE)
  plan.removeUpperFloor()
  press('Backspace')

  expect(announcementRegion()).not.toHaveTextContent(NEWER_CHANGE)
})
