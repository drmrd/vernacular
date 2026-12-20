import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import { cantedBayWalls, turned, turnedRectangleWalls } from '../roof/roof-tool-test-support'
import {
  liveRegionText,
  mountArmed,
  moveCandidateTo,
  planNotice,
  press,
  stackAround,
  stackTurnedAt,
} from './chimney-tool-test-support'

const OPEN_FLOOR: Point = { x: 2000, y: 3000 }

const QUARTER_TURN = Math.PI / 2
const EIGHTH_TURN = Math.PI / 4
const NEAR_WEST_WALL: Point = { x: 150, y: 3000 }
const ANOTHER_OPEN_SPOT: Point = { x: 5000, y: 3000 }
const OCCUPIED = 'A chimney already stands there'
const AT_A_WALL_45 = 'The wall sets the angle here. Held angle 45 degrees'
const NEAR_SOUTH_WALL: Point = { x: 4000, y: 150 }
const SKEW_DEGREES = 33.69
const SKEW_RADIANS = (SKEW_DEGREES * Math.PI) / 180

/** A room with slanted walls, so one R turns 45 degrees and a turned ghost differs from an unturned one. */
const SLANTED_ROOM = { walls: cantedBayWalls() }

const HELD_KEYS: ReadonlyArray<readonly [string, KeyboardEventInit]> = [
  ['Meta', { metaKey: true }],
  ['Control', { ctrlKey: true }],
  ['Alt', { altKey: true }],
]

const fieldsOfTheTest: HTMLElement[] = []

afterEach(() => {
  fieldsOfTheTest.splice(0).forEach((field) => field.remove())
})

/** Puts an element on the page and moves focus to it, as a user's click or Tab would. */
function focusedElement(tag: 'input' | 'button'): HTMLElement {
  const element = document.createElement(tag)
  document.body.append(element)
  fieldsOfTheTest.push(element)
  act(() => element.focus())
  return element
}

describe('R and Shift+R with the Chimney tool', () => {
  it('turns the ghost one stop about the pointer at once, says the angle, and a press places it turned', async () => {
    const { moveTo, pressAt, ghostCorners, chimneys } = await mountArmed(SLANTED_ROOM)
    moveTo(OPEN_FLOOR)

    await press('r')

    expect(ghostCorners()).toEqual(stackTurnedAt(OPEN_FLOOR, EIGHTH_TURN))
    expect(ghostCorners()).not.toEqual(stackAround(OPEN_FLOOR))
    expect(liveRegionText()).toBe('Angle 45 degrees')
    pressAt(OPEN_FLOOR)
    expect(chimneys()).toHaveLength(1)
    expect(chimneys()[0]!.rotation).toBeCloseTo(EIGHTH_TURN, 9)
  })

  it('returns to 0 after a full circle of presses of R, and says so', async () => {
    const { moveTo, ghostCorners } = await mountArmed(SLANTED_ROOM)
    moveTo(OPEN_FLOOR)

    await press('r', 3)
    expect(ghostCorners()).toEqual(stackTurnedAt(OPEN_FLOOR, 3 * EIGHTH_TURN))
    expect(liveRegionText()).toBe('Angle 135 degrees')
    await press('r', 5)

    expect(ghostCorners()).toEqual(stackAround(OPEN_FLOOR))
    expect(liveRegionText()).toBe('Angle 0 degrees')
  })

  it('turns the other way with Shift, from 0 to 315 degrees', async () => {
    const { moveTo, ghostCorners } = await mountArmed(SLANTED_ROOM)
    moveTo(OPEN_FLOOR)

    await press('R', 1, { shiftKey: true })

    expect(ghostCorners()).toEqual(stackTurnedAt(OPEN_FLOOR, 7 * EIGHTH_TURN))
    expect(liveRegionText()).toBe('Angle 315 degrees')
  })

  it('steps by 90 degrees inside a room whose walls are square to each other, and places the stack turned', async () => {
    const { moveTo, pressAt, chimneys } = await mountArmed()
    moveTo(OPEN_FLOOR)

    await press('r')

    expect(liveRegionText()).toBe('Angle 90 degrees')
    pressAt(OPEN_FLOOR)
    expect(chimneys()[0]!.rotation).toBeCloseTo(QUARTER_TURN, 9)
  })

  it('keeps the wall rotation on a ghost that snaps, shows the held turn once the pointer leaves the wall', async () => {
    const { moveTo, pressAt, ghostCorners, stackWhereItSnaps, chimneys } =
      await mountArmed(SLANTED_ROOM)
    moveTo(NEAR_WEST_WALL)

    await press('r')

    expect(liveRegionText()).toBe(AT_A_WALL_45)
    expect(ghostCorners()).toEqual(stackWhereItSnaps(NEAR_WEST_WALL))
    pressAt(NEAR_WEST_WALL)
    expect(chimneys()[0]!.rotation).toBeCloseTo(QUARTER_TURN, 9)
    moveTo(OPEN_FLOOR)
    expect(ghostCorners()).toEqual(stackTurnedAt(OPEN_FLOOR, EIGHTH_TURN))
  })

  it('still turns the ghost while a plain button holds focus', async () => {
    const { moveTo, ghostCorners } = await mountArmed(SLANTED_ROOM)
    moveTo(OPEN_FLOOR)
    focusedElement('button')

    await press('r')

    expect(ghostCorners()).toEqual(stackTurnedAt(OPEN_FLOOR, EIGHTH_TURN))
    expect(liveRegionText()).toBe('Angle 45 degrees')
  })
})

describe('R with the Chimney tool when it is not the tool key', () => {
  it.each(HELD_KEYS)(
    'does nothing while %s is held: the ghost stays unturned and nothing is said',
    async (_name, modifiers) => {
      const { moveTo, pressAt, ghostCorners, chimneys } = await mountArmed(SLANTED_ROOM)
      moveTo(OPEN_FLOOR)
      const saidBefore = liveRegionText()

      await press('r', 1, modifiers)

      expect(ghostCorners()).toEqual(stackAround(OPEN_FLOOR))
      expect(liveRegionText()).toBe(saidBefore)
      pressAt(OPEN_FLOOR)
      expect(chimneys()).toHaveLength(1)
      expect(chimneys()[0]!.rotation).toBe(0)
    },
  )

  it('does nothing while focus is in a text field: the ghost stays unturned and nothing is said', async () => {
    const { moveTo, pressAt, ghostCorners, chimneys } = await mountArmed(SLANTED_ROOM)
    moveTo(OPEN_FLOOR)
    const saidBefore = liveRegionText()
    const field = focusedElement('input')

    fireEvent.keyDown(field, { key: 'r', bubbles: true })

    expect(ghostCorners()).toEqual(stackAround(OPEN_FLOOR))
    expect(liveRegionText()).toBe(saidBefore)
    pressAt(OPEN_FLOOR)
    expect(chimneys()[0]!.rotation).toBe(0)
  })
})

describe('the rotation that the Chimney tool holds', () => {
  it('starts at 0 each time the tool is chosen again', async () => {
    const { pressAt, chimneys } = await mountArmed()
    await press('r')
    await userEvent.click(screen.getByRole('radio', { name: 'Select' }))
    await userEvent.click(screen.getByRole('radio', { name: 'Chimney' }))
    act(() => (document.activeElement as HTMLElement).blur())

    pressAt(OPEN_FLOOR)

    expect(chimneys()).toHaveLength(1)
    expect(chimneys()[0]!.rotation).toBe(0)
  })

  it('is told through the same live regions as before, with no new one for R', async () => {
    const { moveTo } = await mountArmed()
    moveTo(OPEN_FLOOR)
    const regionsBefore = document.querySelectorAll('[aria-live], [role="status"]').length

    await press('r')

    expect(document.querySelectorAll('[aria-live], [role="status"]')).toHaveLength(regionsBefore)
  })
})

describe('R with the Chimney tool in the cases of a held key, a placement, a candidate, and a refusal', () => {
  it('turns one stop on each repeat of a held R', async () => {
    const { moveTo, ghostCorners } = await mountArmed(SLANTED_ROOM)
    moveTo(OPEN_FLOOR)

    await press('r')
    await press('r', 2, { repeat: true })

    expect(ghostCorners()).toEqual(stackTurnedAt(OPEN_FLOOR, 3 * EIGHTH_TURN))
    expect(liveRegionText()).toBe('Angle 135 degrees')
  })

  it('keeps the turn after a placement, so the next stack has the same angle', async () => {
    const { pressAt, moveTo, ghostCorners, chimneys } = await mountArmed(SLANTED_ROOM)
    moveTo(OPEN_FLOOR)
    await press('r')
    pressAt(OPEN_FLOOR)

    moveTo(ANOTHER_OPEN_SPOT)
    expect(ghostCorners()).toEqual(stackTurnedAt(ANOTHER_OPEN_SPOT, EIGHTH_TURN))
    pressAt(ANOTHER_OPEN_SPOT)

    expect(chimneys()).toHaveLength(2)
    expect(chimneys()[1]!.rotation).toBeCloseTo(EIGHTH_TURN, 9)
  })

  it('turns the candidate that the arrow keys move, and Enter places it turned', async () => {
    const { candidate, ghostCorners, chimneys } = await mountArmed(SLANTED_ROOM)
    await moveCandidateTo(candidate, OPEN_FLOOR)

    await press('r')

    expect(ghostCorners()).toEqual(stackTurnedAt(OPEN_FLOOR, EIGHTH_TURN))
    expect(liveRegionText()).toBe('Angle 45 degrees')
    await press('Enter')
    expect(chimneys()).toHaveLength(1)
    expect(chimneys()[0]!.rotation).toBeCloseTo(EIGHTH_TURN, 9)
  })

  it('keeps the turn after Enter places a stack, so the next stack set with Enter has the same angle', async () => {
    const { candidate, chimneys } = await mountArmed(SLANTED_ROOM)
    await moveCandidateTo(candidate, OPEN_FLOOR)
    await press('r')
    await press('Enter')

    await moveCandidateTo(candidate, ANOTHER_OPEN_SPOT)
    await press('Enter')

    expect(chimneys()).toHaveLength(2)
    expect(chimneys()[1]!.rotation).toBeCloseTo(EIGHTH_TURN, 9)
  })

  it('replaces the notice of a refused press with the angle', async () => {
    const { pressAt, chimneys } = await mountArmed()
    pressAt(OPEN_FLOOR)
    pressAt(OPEN_FLOOR)
    expect(planNotice()).toBe(OCCUPIED)

    await press('r')

    expect(chimneys()).toHaveLength(1)
    expect(liveRegionText()).toBe('Angle 90 degrees')
    expect(planNotice()).toBeNull()
  })

  it('says a fractional angle with two decimals in a room that is not square to the axes', async () => {
    const { moveTo, ghostCorners } = await mountArmed({ walls: turnedRectangleWalls(SKEW_DEGREES) })
    const inRoom = turned({ x: 4000, y: 3000 }, SKEW_DEGREES)
    const roomCenter = { x: Math.round(inRoom.x), y: Math.round(inRoom.y) }
    moveTo(roomCenter)

    await press('r')

    expect(liveRegionText()).toBe('Angle 33.69 degrees')
    expect(ghostCorners()).toEqual(stackTurnedAt(roomCenter, SKEW_RADIANS))
  })

  it('turns forward, not back, when the key arrives as a capital R without Shift', async () => {
    const { moveTo, ghostCorners } = await mountArmed(SLANTED_ROOM)
    moveTo(OPEN_FLOOR)

    await press('R')

    expect(ghostCorners()).toEqual(stackTurnedAt(OPEN_FLOOR, EIGHTH_TURN))
    expect(liveRegionText()).toBe('Angle 45 degrees')
  })
})

describe('what R says at a wall and away from one', () => {
  it('says that the wall sets the angle, and what angle is held, while the ghost snaps to a wall', async () => {
    const { moveTo } = await mountArmed()
    moveTo(NEAR_SOUTH_WALL)

    await press('r')

    expect(liveRegionText()).toBe('The wall sets the angle here. Held angle 90 degrees')
  })

  it('says the held angle after each press of R at a wall', async () => {
    const { moveTo } = await mountArmed(SLANTED_ROOM)
    moveTo(NEAR_WEST_WALL)

    await press('r', 2)

    expect(liveRegionText()).toBe('The wall sets the angle here. Held angle 90 degrees')
  })

  it('says only the angle when the pointer is away from every wall', async () => {
    const { moveTo } = await mountArmed()
    moveTo(OPEN_FLOOR)

    await press('r')

    expect(liveRegionText()).toBe('Angle 90 degrees')
  })

  it('says only the angle again after the pointer leaves the wall and R is pressed', async () => {
    const { moveTo } = await mountArmed()
    moveTo(NEAR_SOUTH_WALL)
    await press('r')

    moveTo(OPEN_FLOOR)
    await press('r')

    expect(liveRegionText()).toBe('Angle 180 degrees')
  })
})

describe('a press with no pointer move before it', () => {
  it('sets the ghost where the press landed, so R turns it there by the stops of that room', async () => {
    const { moveTo, tapAt, ghostCorners } = await mountArmed(SLANTED_ROOM)
    moveTo(OPEN_FLOOR)
    await press('ArrowLeft')

    tapAt(ANOTHER_OPEN_SPOT)
    await press('r')

    expect(ghostCorners()).toEqual(stackTurnedAt(ANOTHER_OPEN_SPOT, EIGHTH_TURN))
    expect(liveRegionText()).toBe('Angle 45 degrees')
  })
})

describe('R as a key the Chimney tool claims', () => {
  function keyDown(key: string, modifiers: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent('keydown', {
      key,
      bubbles: true,
      cancelable: true,
      ...modifiers,
    })
    act(() => {
      window.dispatchEvent(event)
    })
    return event
  }

  it.each([
    ['R', {}],
    ['R', { shiftKey: true }],
  ])('keeps the browser from acting on %s with %o', async (key, modifiers) => {
    await mountArmed()

    expect(keyDown(key, modifiers).defaultPrevented).toBe(true)
  })

  it('leaves Ctrl+R to the browser', async () => {
    await mountArmed()

    expect(keyDown('r', { ctrlKey: true }).defaultPrevented).toBe(false)
  })

  it('leaves R typed in a text field to the field', async () => {
    await mountArmed()
    const field = focusedElement('input')
    const event = new KeyboardEvent('keydown', { key: 'r', bubbles: true, cancelable: true })

    field.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(false)
  })
})
