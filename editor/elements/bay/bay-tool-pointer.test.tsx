import { act, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BAY_MESSAGES, createBay, createOpening, type Point } from '../../../core'
import { houseFloor, houseProject } from '../../../core/bay/bay-house-test-support'
import { keyOf, mountArmed, planNotice, GROUND_FLOOR_ID } from './bay-tool-test-support'

const MIDDLE_BUTTON = 1
const SECONDARY_BUTTON = 2

const OUTSIDE_SOUTH_WALL: Point = { x: 4000, y: -100 }
const INSIDE_THE_HOUSE: Point = { x: 4000, y: 100 }
const OUTSIDE_NORTH_WALL: Point = { x: 2000, y: 6100 }
const BEYOND_REACH_OF_EVERY_WALL = 1000
const SECOND_SPOT: Point = { x: 1400, y: -100 }

function bayOption(number: number): HTMLElement | null {
  return screen.queryByRole('option', { name: new RegExp(`^Bay window ${number},`) })
}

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

describe('one press with the Bay window tool', () => {
  it('places one canted bay on the outside of the nearest wall, at the point along it', async () => {
    const { pressAt, bays, dispatched } = await mountArmed()

    pressAt(OUTSIDE_SOUTH_WALL)

    expect(dispatched().map((command) => command.type)).toEqual(['floor/add-bay'])
    expect(bays()).toHaveLength(1)
    const placed = bays()[0]!
    expect(placed).toEqual(
      createBay({ id: placed.id, hostWallId: 'wall-0', position: 4000, side: 'negative' }),
    )
  })

  it('keeps the bay outside the house when the press is inside it', async () => {
    const { pressAt, bays } = await mountArmed()

    pressAt(INSIDE_THE_HOUSE)

    expect(bays()).toHaveLength(1)
    expect(bays()[0]).toMatchObject({ hostWallId: 'wall-0', side: 'negative' })
  })

  it('takes the wall nearest the press, measuring along it from its start', async () => {
    const { pressAt, bays } = await mountArmed()

    pressAt(OUTSIDE_NORTH_WALL)

    expect(bays()[0]).toMatchObject({ hostWallId: 'wall-2', position: 6000, side: 'negative' })
  })

  it('is one undo step that leaves the floor with no bays', async () => {
    const { pressAt, bays, session } = await mountArmed()
    pressAt(OUTSIDE_SOUTH_WALL)
    expect(bays()).toHaveLength(1)

    act(() => session.undo())

    expect(bays()).toEqual([])
    expect(session.canUndo()).toBe(false)
  })

  it('selects the new bay, whose proxy is named "Bay window 1" and selected', async () => {
    const { pressAt, bays, selection } = await mountArmed()

    pressAt(OUTSIDE_SOUTH_WALL)

    expect([...selection.getSelectedIds()]).toEqual([keyOf(bays()[0]!)])
    expect(screen.getByRole('option', { name: /^Bay window 1,/ })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  it('leaves the Bay window tool armed, and a second press elsewhere adds "Bay window 2"', async () => {
    const { pressAt, bays } = await mountArmed()
    pressAt(OUTSIDE_SOUTH_WALL)
    expect(screen.getByRole('radio', { name: 'Bay window' })).toBeChecked()

    pressAt(SECOND_SPOT)

    expect(bays()).toHaveLength(2)
    expect(bayOption(2)).toBeInTheDocument()
  })

  it('places one bay, not two, under StrictMode', async () => {
    const { pressAt, bays, dispatched } = await mountArmed({ strictMode: true })

    pressAt(OUTSIDE_SOUTH_WALL)

    expect(bays()).toHaveLength(1)
    expect(dispatched()).toHaveLength(1)
  })

  it.each([
    ['the middle button', MIDDLE_BUTTON],
    ['the secondary button', SECONDARY_BUTTON],
  ])('places nothing with %s', async (_name, button) => {
    const { pressAt, bays, dispatched } = await mountArmed()

    pressAt(OUTSIDE_SOUTH_WALL, { button })

    expect(bays()).toEqual([])
    expect(dispatched()).toEqual([])
  })

  it('places nothing farther from every wall than the snap radius, and says where a bay goes', async () => {
    const { pressAt, bays, dispatched, selection, snapRadiusMm } = await mountArmed()
    expect(snapRadiusMm()).toBeLessThan(BEYOND_REACH_OF_EVERY_WALL)

    pressAt({ x: 4000, y: -BEYOND_REACH_OF_EVERY_WALL })

    expect(bays()).toEqual([])
    expect(dispatched()).toEqual([])
    expect(selection.getSelectedIds().size).toBe(0)
    expect(planNotice()).toMatch(/wall/i)
  })

  it('places nothing when no floor is active', async () => {
    const { pressAt, bays, dispatched } = await mountArmed({ activeFloorId: null })

    pressAt(OUTSIDE_SOUTH_WALL)

    expect(bays()).toEqual([])
    expect(dispatched()).toEqual([])
  })
})

describe('a bay placed with the ground floor active', () => {
  it('stands on the ground floor and its proxy follows that floor', async () => {
    const { pressAt, session } = await mountArmed({ upperFloor: true })

    pressAt(OUTSIDE_SOUTH_WALL)

    const ground = session.getProject().floors.find((floor) => floor.id === GROUND_FLOOR_ID)
    expect(ground?.bays).toHaveLength(1)
    expect(bayOption(1)).toBeInTheDocument()
  })
})

describe('a press where a rule refuses the bay', () => {
  it('adds nothing, says why, and leaves the selection as it was', async () => {
    const { pressAt, bays, dispatched, selection } = await mountArmed({
      project: houseWithDoor(),
    })

    pressAt(OUTSIDE_SOUTH_WALL)

    expect(planNotice()).toBe(BAY_MESSAGES.acrossAnOpening)
    expect(bays()).toEqual([])
    expect(dispatched()).toEqual([])
    expect(selection.getSelectedIds().size).toBe(0)
  })

  it('places a bay at the next press, away from the door', async () => {
    const { pressAt, bays } = await mountArmed({ project: houseWithDoor() })
    pressAt(OUTSIDE_SOUTH_WALL)

    pressAt({ x: 1500, y: -100 })

    expect(bays()).toHaveLength(1)
    expect(planNotice()).toBeNull()
  })
})
