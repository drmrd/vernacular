import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  OPENING_NODE_PREFIX,
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  type Project,
} from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { GROUND_FLOOR_ID, mountRoofTool, planNotice } from '../elements/roof/roof-tool-test-support'
import { pressEscape } from './plan-keyboard-test-support'

afterEach(cleanup)

const WALL_ID = 'south'
const CROSSING = 'The opening would cross another opening on its wall'

// door-a spans 1550 to 2450 along the wall, and door-b starts inside it.
const IN_DOOR_A = { x: 1800, y: 0 }
const SLID_100_WEST = { x: 1700, y: 0 }
const CLEAR_OF_DOOR_B = { x: 800, y: 0 }
const WEST_JAMB = { x: 1550, y: 0 }
const WEST_JAMB_150_WEST = { x: 1400, y: 0 }

const door = (id: string, position: number) =>
  createOpening({ id, type: 'single-swing-door', hostWallId: WALL_ID, position, width: 900 })

/** An invented plan whose one wall already holds two doors that cross, as an older file can. */
function planWithCrossingDoors(): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: 0, y: 0 }, { x: 8000, y: 0 }, { id: WALL_ID })
  const floor = createFloor('Ground', { id: GROUND_FLOOR_ID, walls: [wall] })
  project.floors = [{ ...floor, openings: [door('door-a', 2000), door('door-b', 2400)] }]
  return project
}

function mountSelectedDoor() {
  const plan = mountRoofTool({ project: planWithCrossingDoors() })
  plan.turnSnappingOff()
  act(() => plan.selection.select(elementRefOf(`${OPENING_NODE_PREFIX}door-a`)))
  return { ...plan, doorA: () => plan.session.getProject().floors[0]!.openings[0]! }
}

describe('a drag of an opening in a stored overlap to where the rule refuses it', () => {
  it('says why while the pointer is still held, and keeps the opening where it was', () => {
    const plan = mountSelectedDoor()

    plan.pressDown(IN_DOOR_A)
    plan.dragTo(SLID_100_WEST)

    expect(plan.doorA().position).toBe(2000)
    expect(planNotice()).toBe(CROSSING)
  })

  it('takes the sentence away at a later step that the rule allows', () => {
    const plan = mountSelectedDoor()
    plan.pressDown(IN_DOOR_A)
    plan.dragTo(SLID_100_WEST)
    expect(planNotice()).toBe(CROSSING)

    plan.dragTo(CLEAR_OF_DOOR_B)

    expect(plan.doorA().position).toBe(CLEAR_OF_DOOR_B.x)
    expect(planNotice()).toBeNull()
  })

  it('keeps the sentence after the release, and the last place that the rule allowed', () => {
    const plan = mountSelectedDoor()
    plan.pressDown(IN_DOOR_A)
    plan.dragTo(CLEAR_OF_DOOR_B)

    plan.dragTo(SLID_100_WEST)
    plan.release(SLID_100_WEST)

    expect(plan.doorA().position).toBe(CLEAR_OF_DOOR_B.x)
    expect(planNotice()).toBe(CROSSING)
  })

  it('takes the sentence away when Escape ends the drag', async () => {
    const plan = mountSelectedDoor()
    plan.pressDown(IN_DOOR_A)
    plan.dragTo(SLID_100_WEST)
    expect(planNotice()).toBe(CROSSING)

    await pressEscape()

    expect(plan.doorA().position).toBe(2000)
    expect(planNotice()).toBeNull()
  })
})

describe('a resize of an opening in a stored overlap that the rule refuses', () => {
  it('says why while the jamb is still held, and keeps the width', () => {
    const plan = mountSelectedDoor()

    plan.pressDown(WEST_JAMB)
    plan.dragTo(WEST_JAMB_150_WEST)

    expect(plan.doorA().width).toBe(900)
    expect(planNotice()).toBe(CROSSING)
  })
})
