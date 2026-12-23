import { act, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { addChimney, createChimney, type Point } from '../../../core'
import {
  GROUND_FLOOR_ID,
  keyOf,
  mountArmed,
  planNotice,
  UPPER_FLOOR_ID,
} from './chimney-tool-test-support'

const MIDDLE_BUTTON = 1
const SECONDARY_BUTTON = 2
const STACK_SIZE_MM = 610
const HEIGHT_ABOVE_ROOF_MM = 914
const OCCUPIED = 'A chimney already stands there'

const FIRST: Point = { x: 2000, y: 3000 }
const INSIDE_FIRST: Point = { x: 2100, y: 3100 }
const SECOND: Point = { x: 4000, y: 3000 }
// Outside a stack at FIRST, though a stack here would cut into it.
const CUTS_INTO_FIRST: Point = { x: 2500, y: 3000 }
const TOUCHING_WEST_OF_FIRST: Point = { x: 2000 - STACK_SIZE_MM, y: 3000 }
const ON_SOUTH_WALL: Point = { x: 4000, y: 0 }
const FLUSH_ON_SOUTH_WALL_Y = 405
const OUTSIDE_SOUTHWEST: Point = { x: -1000, y: -1000 }
const OUTSIDE_NORTHEAST: Point = { x: 9000, y: 7000 }

function chimneyOption(name: string): HTMLElement | null {
  return screen.queryByRole('option', { name })
}

describe('one press with the Chimney tool', () => {
  it('places one stack of the default size centered on the point, on the active floor', async () => {
    const { pressAt, chimneys, dispatched } = await mountArmed()

    pressAt(FIRST)

    expect(dispatched().map((command) => command.type)).toEqual(['project/add-chimney'])
    expect(chimneys()).toHaveLength(1)
    const stack = chimneys()[0]!
    expect(Math.round(stack.position.x)).toBe(FIRST.x)
    expect(Math.round(stack.position.y)).toBe(FIRST.y)
    expect(stack.width).toBe(STACK_SIZE_MM)
    expect(stack.depth).toBe(STACK_SIZE_MM)
    expect(stack.rotation).toBe(0)
    expect(stack.baseFloorId).toBe(GROUND_FLOOR_ID)
    expect(stack.heightAboveRoof).toBe(HEIGHT_ABOVE_ROOF_MM)
  })

  it('is one undo step that leaves the project with no stacks', async () => {
    const { pressAt, chimneys, session } = await mountArmed()
    pressAt(FIRST)
    expect(chimneys()).toHaveLength(1)

    session.undo()

    expect(chimneys()).toEqual([])
    expect(session.canUndo()).toBe(false)
  })

  it('selects the new stack, and its proxy is named "Chimney 1" and selected', async () => {
    const { pressAt, chimneys, selection } = await mountArmed()

    pressAt(FIRST)

    expect([...selection.getSelectedIds()]).toEqual([keyOf(chimneys()[0]!)])
    expect(screen.getByRole('option', { name: 'Chimney 1' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  it('leaves the Chimney tool armed, and a second press elsewhere adds "Chimney 2"', async () => {
    const { pressAt, chimneys } = await mountArmed()
    pressAt(FIRST)
    expect(screen.getByRole('radio', { name: 'Chimney' })).toBeChecked()

    pressAt(SECOND)

    expect(chimneys()).toHaveLength(2)
    expect(screen.getByRole('option', { name: 'Chimney 2' })).toBeInTheDocument()
  })

  it('places the stack at a tap that had no pointer move before it', async () => {
    const { tapAt, chimneys } = await mountArmed()

    tapAt(FIRST)

    expect(chimneys()).toHaveLength(1)
    expect(Math.round(chimneys()[0]!.position.x)).toBe(FIRST.x)
    expect(Math.round(chimneys()[0]!.position.y)).toBe(FIRST.y)
  })

  it('places one stack, not two, under StrictMode', async () => {
    const { pressAt, chimneys, dispatched } = await mountArmed({ strictMode: true })

    pressAt(FIRST)

    expect(chimneys()).toHaveLength(1)
    expect(dispatched()).toHaveLength(1)
  })
})

describe('a stack placed with the ground floor active', () => {
  it('has its proxy on the ground floor and, once the upper floor is active, on that floor too', async () => {
    const { pressAt, changeActiveFloor, chimneys } = await mountArmed({ upperFloor: true })

    pressAt(FIRST)

    expect(chimneys()[0]!.baseFloorId).toBe(GROUND_FLOOR_ID)
    expect(chimneyOption('Chimney 1')).toBeInTheDocument()
    changeActiveFloor(UPPER_FLOOR_ID)
    expect(chimneyOption('Chimney 1')).toBeInTheDocument()
  })
})

describe('a stack placed with the upper floor active', () => {
  it('starts on the upper floor and shows on no floor below', async () => {
    const { pressAt, changeActiveFloor, chimneys } = await mountArmed({
      upperFloor: true,
      activeFloorId: UPPER_FLOOR_ID,
    })

    pressAt(FIRST)

    expect(chimneys()[0]!.baseFloorId).toBe(UPPER_FLOOR_ID)
    expect(chimneyOption('Chimney 1')).toBeInTheDocument()
    changeActiveFloor(GROUND_FLOOR_ID)
    expect(chimneyOption('Chimney 1')).toBeNull()
  })
})

describe('a press that would overlap a stack that already stands', () => {
  it('inside it adds nothing, says so, and leaves the selection as it was', async () => {
    const { pressAt, chimneys, selection, session } = await mountArmed()
    pressAt(FIRST)
    act(() => selection.clear())

    pressAt(INSIDE_FIRST)

    expect(chimneys()).toHaveLength(1)
    expect(planNotice()).toBe(OCCUPIED)
    expect(selection.getSelectedIds().size).toBe(0)
    session.undo()
    expect(session.canUndo()).toBe(false)
  })

  it('from beside it adds nothing and says so', async () => {
    const { pressAt, chimneys, dispatched } = await mountArmed()
    pressAt(FIRST)

    pressAt(CUTS_INTO_FIRST)

    expect(chimneys()).toHaveLength(1)
    expect(dispatched()).toHaveLength(1)
    expect(planNotice()).toBe(OCCUPIED)
  })

  it('but only touches it places a second stack', async () => {
    const { pressAt, chimneys, session } = await mountArmed()
    act(() =>
      session.dispatch(
        addChimney(
          createChimney({ position: TOUCHING_WEST_OF_FIRST, baseFloorId: GROUND_FLOOR_ID }),
        ),
      ),
    )

    pressAt(FIRST)

    expect(chimneys()).toHaveLength(2)
    expect(planNotice()).toBeNull()
  })

  it('is followed by a press 2000 mm away that adds a stack', async () => {
    const { pressAt, chimneys } = await mountArmed()
    pressAt(FIRST)
    pressAt(INSIDE_FIRST)

    pressAt(SECOND)

    expect(chimneys()).toHaveLength(2)
  })
})

describe('a press that does not place a stack', () => {
  it('with the secondary button adds nothing', async () => {
    const { pressAt, chimneys, dispatched } = await mountArmed()

    pressAt(FIRST, { button: SECONDARY_BUTTON })

    expect(chimneys()).toEqual([])
    expect(dispatched()).toEqual([])
  })

  it('with the middle button, which pans, adds nothing', async () => {
    const { pressAt, chimneys } = await mountArmed()

    pressAt(FIRST, { button: MIDDLE_BUTTON })

    expect(chimneys()).toEqual([])
  })

  it('that starts a pan with the space bar held adds nothing', async () => {
    const { pressAt, holdSpace, releaseSpace, chimneys } = await mountArmed()

    holdSpace()
    pressAt(FIRST)
    releaseSpace()

    expect(chimneys()).toEqual([])
  })

  it('with no active floor adds nothing and does not throw', async () => {
    const { pressAt, chimneys, dispatched, session } = await mountArmed({ activeFloorId: null })

    pressAt(FIRST)

    expect(chimneys()).toEqual([])
    expect(dispatched()).toEqual([])
    expect(session.canUndo()).toBe(false)
  })
})

describe('a press on a wall with the Chimney tool', () => {
  it('selects no wall, only the stack it places', async () => {
    const { pressAt, chimneys, selection } = await mountArmed()

    pressAt(ON_SOUTH_WALL)

    expect(chimneys()).toHaveLength(1)
    expect([...selection.getSelectedIds()]).toEqual([keyOf(chimneys()[0]!)])
  })

  it('sets the stack flush on the wall face on the positive side of the center line', async () => {
    const { pressAt, chimneys } = await mountArmed()

    pressAt(ON_SOUTH_WALL)

    expect(Math.round(chimneys()[0]!.position.x)).toBe(ON_SOUTH_WALL.x)
    expect(Math.round(chimneys()[0]!.position.y)).toBe(FLUSH_ON_SOUTH_WALL_Y)
  })

  it('as a drag across the walls starts no marquee and selects only the stack it places', async () => {
    const { dragFromTo, chimneys, selection } = await mountArmed()

    dragFromTo(OUTSIDE_SOUTHWEST, OUTSIDE_NORTHEAST)

    expect(chimneys()).toHaveLength(1)
    expect([...selection.getSelectedIds()]).toEqual([keyOf(chimneys()[0]!)])
  })
})
