import { describe, expect, it } from 'vitest'
import { BAY_MESSAGES, createOpening, type Point } from '../../../core'
import { houseFloor, houseProject } from '../../../core/bay/bay-house-test-support'
import { mountArmed, planNotice, UPPER_FLOOR_ID } from './bay-tool-test-support'

const MIDDLE_OF_SOUTH_WALL: Point = { x: 4000, y: -100 }
const NEAR_THE_WEST_END: Point = { x: 2000, y: -100 }
const PAST_THE_WEST_END: Point = { x: 600, y: -100 }
const BESIDE_THE_EAST_WALL: Point = { x: 8100, y: 3000 }
const INSIDE_THE_HOUSE: Point = { x: 4000, y: 100 }
const BEYOND_REACH_OF_EVERY_WALL = 1000

/** A house with a door across the middle of its south wall, where no bay may stand. */
function houseWithDoor() {
  const door = createOpening({
    id: 'door',
    type: 'door',
    hostWallId: 'south',
    position: 4000,
    width: 900,
  })
  return houseProject(houseFloor([], { openings: [door] }))
}

describe('the ghost of the Bay window tool', () => {
  it('shows nothing before the pointer is over the plan', async () => {
    const { ghostCorners } = await mountArmed()

    expect(ghostCorners()).toBeNull()
  })

  it('shows the bay that a press would place, at its centerlines on the outside of the wall', async () => {
    const { moveTo, ghostCorners, bays } = await mountArmed()

    moveTo(MIDDLE_OF_SOUTH_WALL)

    expect(ghostCorners()).toEqual([
      { x: 2800, y: 0 },
      { x: 3400, y: -600 },
      { x: 4600, y: -600 },
      { x: 5200, y: 0 },
    ])
    expect(bays()).toEqual([])
  })

  it('follows the pointer along the wall', async () => {
    const { moveTo, ghostCorners } = await mountArmed()
    moveTo(MIDDLE_OF_SOUTH_WALL)

    moveTo(NEAR_THE_WEST_END)

    expect(ghostCorners()).toEqual([
      { x: 800, y: 0 },
      { x: 1400, y: -600 },
      { x: 2600, y: -600 },
      { x: 3200, y: 0 },
    ])
  })

  it('stays on the outside of the wall when the pointer is inside the house', async () => {
    const { moveTo, ghostCorners } = await mountArmed()

    moveTo(INSIDE_THE_HOUSE)

    expect(ghostCorners()).toEqual([
      { x: 2800, y: 0 },
      { x: 3400, y: -600 },
      { x: 4600, y: -600 },
      { x: 5200, y: 0 },
    ])
  })

  it('slides along the wall to keep clear of its end, as the placed bay does', async () => {
    const { moveTo, ghostCorners } = await mountArmed()

    moveTo(PAST_THE_WEST_END)

    expect(ghostCorners()).toEqual([
      { x: 200, y: 0 },
      { x: 800, y: -600 },
      { x: 2000, y: -600 },
      { x: 2600, y: 0 },
    ])
  })

  it('moves to the wall nearest the pointer', async () => {
    const { moveTo, ghostCorners } = await mountArmed()

    moveTo(BESIDE_THE_EAST_WALL)

    expect(ghostCorners()).toEqual([
      { x: 8000, y: 1800 },
      { x: 8000, y: 4200 },
      { x: 8600, y: 2400 },
      { x: 8600, y: 3600 },
    ])
  })

  it('goes when the pointer leaves the plan', async () => {
    const { moveTo, leavePlan, ghostCorners } = await mountArmed()
    moveTo(MIDDLE_OF_SOUTH_WALL)

    leavePlan()

    expect(ghostCorners()).toBeNull()
  })

  it('shows nothing when the pointer is farther from every wall than the snap radius', async () => {
    const { moveTo, ghostCorners, snapRadiusMm } = await mountArmed()
    expect(snapRadiusMm()).toBeLessThan(BEYOND_REACH_OF_EVERY_WALL)

    moveTo({ x: 4000, y: -BEYOND_REACH_OF_EVERY_WALL })

    expect(ghostCorners()).toBeNull()
    expect(planNotice()).toBeNull()
  })

  it('takes the ghost away when the pointer moves beyond the reach of every wall after it showed a bay', async () => {
    const { moveTo, ghostCorners } = await mountArmed()
    moveTo(MIDDLE_OF_SOUTH_WALL)
    expect(ghostCorners()).not.toBeNull()

    moveTo({ x: 4000, y: -BEYOND_REACH_OF_EVERY_WALL })

    expect(ghostCorners()).toBeNull()
  })

  it('shows nothing on a floor with no wall to hold a bay', async () => {
    const { moveTo, ghostCorners } = await mountArmed({
      upperFloor: true,
      activeFloorId: UPPER_FLOOR_ID,
    })

    moveTo(MIDDLE_OF_SOUTH_WALL)

    expect(ghostCorners()).toBeNull()
  })
})

describe('the ghost over a place where a rule refuses the bay', () => {
  it('stays where the bay would stand, as the Chimney ghost does, and gives no reason before a press', async () => {
    const { moveTo, ghostCorners } = await mountArmed({ project: houseWithDoor() })

    moveTo(MIDDLE_OF_SOUTH_WALL)

    expect(ghostCorners()).toEqual([
      { x: 2800, y: 0 },
      { x: 3400, y: -600 },
      { x: 4600, y: -600 },
      { x: 5200, y: 0 },
    ])
    expect(planNotice()).toBeNull()
  })

  it('has the reason of a refused press stand through a pointer move, as the Chimney notice does', async () => {
    const { pressAt, moveTo } = await mountArmed({ project: houseWithDoor() })
    pressAt(MIDDLE_OF_SOUTH_WALL)
    expect(planNotice()).toBe(BAY_MESSAGES.acrossAnOpening)

    moveTo({ x: 1500, y: -100 })

    expect(planNotice()).toBe(BAY_MESSAGES.acrossAnOpening)
  })
})
