import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { CHIMNEY_KIND_ID, type Point } from '../../../core'
import { cantedBayWalls, turned, turnedRectangleWalls } from '../roof/roof-tool-test-support'
import {
  liveRegionText,
  mountArmed,
  press,
  stackAround,
  stackTurnedAt,
} from './chimney-tool-test-support'

const OPEN_FLOOR: Point = { x: 2000, y: 3000 }
const EIGHTH_TURN = Math.PI / 4
const THIRTY_DEGREES = Math.PI / 6
const FIELD_LABEL = 'Placement angle (deg)'

function placementField(): HTMLElement {
  return screen.getByLabelText(FIELD_LABEL)
}

/** Replaces what the placement angle field holds with `entry`, then presses Enter in it. */
async function enterAngle(entry: string): Promise<void> {
  const field = placementField()
  await userEvent.clear(field)
  await userEvent.type(field, `${entry}{Enter}`)
}

describe('the placement angle field of the Chimney tool', () => {
  it('shows in the tool rail once the tool is armed, reading 0', async () => {
    await mountArmed()

    expect(placementField()).toHaveValue('0')
  })

  it('turns the ghost at once on Enter, and a press then places a stack turned by that angle', async () => {
    const { moveTo, pressAt, ghostCorners, chimneys } = await mountArmed()
    moveTo(OPEN_FLOOR)

    await enterAngle('30')

    expect(ghostCorners()).toEqual(stackTurnedAt(OPEN_FLOOR, THIRTY_DEGREES))
    pressAt(OPEN_FLOOR)
    expect(chimneys()).toHaveLength(1)
    expect(chimneys()[0]!.rotation).toBeCloseTo(THIRTY_DEGREES, 9)
  })

  it('places nothing on Enter', async () => {
    const { moveTo, chimneys } = await mountArmed()
    moveTo(OPEN_FLOOR)

    await enterAngle('30')

    expect(chimneys()).toHaveLength(0)
  })

  it('turns the ghost when the field loses focus with an entry in it', async () => {
    const { moveTo, ghostCorners } = await mountArmed()
    moveTo(OPEN_FLOOR)
    const field = placementField()
    await userEvent.clear(field)
    await userEvent.type(field, '45')

    await userEvent.tab()

    expect(ghostCorners()).toEqual(stackTurnedAt(OPEN_FLOOR, EIGHTH_TURN))
  })

  it('reads the angle that R turned to', async () => {
    const { moveTo } = await mountArmed()
    moveTo(OPEN_FLOOR)

    await press('r')

    expect(placementField()).toHaveValue('90')
  })

  it('does not turn the stack when R is typed inside it', async () => {
    const { moveTo, pressAt, ghostCorners, chimneys } = await mountArmed()
    moveTo(OPEN_FLOOR)
    const saidBefore = liveRegionText()

    await userEvent.type(placementField(), 'r')

    expect(ghostCorners()).toEqual(stackAround(OPEN_FLOOR))
    expect(liveRegionText()).toBe(saidBefore)
    pressAt(OPEN_FLOOR)
    expect(chimneys()[0]!.rotation).toBe(0)
  })

  it('does not turn the stack when Shift+R is typed inside it', async () => {
    const { moveTo, pressAt, ghostCorners, chimneys } = await mountArmed()
    moveTo(OPEN_FLOOR)
    const saidBefore = liveRegionText()

    await userEvent.type(placementField(), '{Shift>}R{/Shift}')

    expect(ghostCorners()).toEqual(stackAround(OPEN_FLOOR))
    expect(liveRegionText()).toBe(saidBefore)
    pressAt(OPEN_FLOOR)
    expect(chimneys()[0]!.rotation).toBe(0)
  })

  it.each([
    ['empty', ''],
    ['not a number', 'abc'],
  ])('keeps the last angle when the entry is %s', async (_name, entry) => {
    const { moveTo, pressAt, ghostCorners, chimneys } = await mountArmed({
      walls: cantedBayWalls(),
    })
    moveTo(OPEN_FLOOR)
    await press('r')

    await enterAngle(entry)

    expect(ghostCorners()).toEqual(stackTurnedAt(OPEN_FLOOR, EIGHTH_TURN))
    pressAt(OPEN_FLOOR)
    expect(chimneys()[0]!.rotation).toBeCloseTo(EIGHTH_TURN, 9)
  })
})

describe('the placement angle field of the Chimney tool while an angle is being typed', () => {
  it('places a stack turned by the typed angle on a press with no Enter before it', async () => {
    const { moveTo, pressAt, chimneys } = await mountArmed()
    moveTo(OPEN_FLOOR)

    await userEvent.clear(placementField())
    await userEvent.type(placementField(), '45')
    pressAt(OPEN_FLOOR)

    expect(chimneys()).toHaveLength(1)
    expect(chimneys()[0]!.rotation).toBeCloseTo(EIGHTH_TURN, 9)
  })

  it('turns the ghost at each keystroke that leaves a finite angle', async () => {
    const { moveTo, ghostCorners } = await mountArmed()
    moveTo(OPEN_FLOOR)
    await userEvent.clear(placementField())

    await userEvent.type(placementField(), '4')
    expect(ghostCorners()).toEqual(stackTurnedAt(OPEN_FLOOR, (4 * Math.PI) / 180))

    await userEvent.type(placementField(), '5')
    expect(ghostCorners()).toEqual(stackTurnedAt(OPEN_FLOOR, EIGHTH_TURN))
  })

  it('leaves the text as typed while the ghost turns, a trailing point included', async () => {
    const { moveTo, ghostCorners } = await mountArmed()
    moveTo(OPEN_FLOOR)
    await userEvent.clear(placementField())

    await userEvent.type(placementField(), '45.')

    expect(placementField()).toHaveValue('45.')
    expect(placementField()).toHaveFocus()
    expect(ghostCorners()).toEqual(stackTurnedAt(OPEN_FLOOR, EIGHTH_TURN))
  })

  it('leaves the text as typed when it holds a finer angle than the field shows', async () => {
    const { moveTo, ghostCorners } = await mountArmed()
    moveTo(OPEN_FLOOR)
    await userEvent.clear(placementField())

    await userEvent.type(placementField(), '30.456')

    expect(placementField()).toHaveValue('30.456')
    expect(ghostCorners()).toEqual(stackTurnedAt(OPEN_FLOOR, (30.456 * Math.PI) / 180))
  })

  it('adds no undo step and dispatches no command', async () => {
    const { moveTo, dispatched, session } = await mountArmed()
    moveTo(OPEN_FLOOR)

    await userEvent.clear(placementField())
    await userEvent.type(placementField(), '45')

    expect(dispatched()).toEqual([])
    expect(session.canUndo()).toBe(false)
  })

  it.each([
    ['empty', ''],
    ['a lone minus sign', '-'],
    ['not a number', 'abc'],
  ])('keeps the last held angle while the entry is %s', async (_name, entry) => {
    const { moveTo, pressAt, ghostCorners, chimneys } = await mountArmed()
    moveTo(OPEN_FLOOR)
    await userEvent.clear(placementField())
    await userEvent.type(placementField(), '45')

    await userEvent.clear(placementField())
    if (entry !== '') await userEvent.type(placementField(), entry)

    expect(ghostCorners()).toEqual(stackTurnedAt(OPEN_FLOOR, EIGHTH_TURN))
    pressAt(OPEN_FLOOR)
    expect(chimneys()[0]!.rotation).toBeCloseTo(EIGHTH_TURN, 9)
  })
})

describe('the placement angle field of the Chimney tool next to the inspector of a selected stack', () => {
  it('is a second field that turns no placed stack', async () => {
    const { pressAt, selection, chimneys } = await mountArmed({ withInspector: true })
    pressAt(OPEN_FLOOR)
    const stack = chimneys()[0]!
    act(() => selection.select({ kind: CHIMNEY_KIND_ID, id: stack.id }))

    const stackField = screen.getByLabelText('Angle (deg)')
    expect(stackField).not.toBe(placementField())

    await enterAngle('45')

    expect(chimneys()[0]!.rotation).toBe(0)
    expect(screen.getByLabelText('Angle (deg)')).toHaveValue('0')
  })
})

describe('the placement angle field of the Chimney tool and the focus', () => {
  it('keeps the focus in the field after Enter, reading what was entered', async () => {
    const { moveTo } = await mountArmed()
    moveTo(OPEN_FLOOR)

    await enterAngle('30')

    expect(placementField()).toHaveFocus()
    expect(placementField()).toHaveValue('30')
  })

  it('still reads the angle that R turns to once the focus has left the field', async () => {
    const { moveTo } = await mountArmed()
    moveTo(OPEN_FLOOR)
    await enterAngle('30')
    act(() => (document.activeElement as HTMLElement).blur())

    await press('r')

    const said = /Angle (\S+) degrees/.exec(liveRegionText())
    expect(said).not.toBeNull()
    expect(placementField()).toHaveValue(said![1])
    expect(placementField()).not.toHaveValue('30')
  })
})

describe('the placement angle field of the Chimney tool when nobody has edited it', () => {
  it('leaves a held angle that is not a round number alone when focus passes through the field', async () => {
    const skewDegrees = Math.atan(2 / 3) * (180 / Math.PI)
    const { moveTo, pressAt, chimneys } = await mountArmed({
      walls: turnedRectangleWalls(skewDegrees),
    })
    const inRoom = turned({ x: 4000, y: 3000 }, skewDegrees)
    const roomCenter = { x: Math.round(inRoom.x), y: Math.round(inRoom.y) }
    moveTo(roomCenter)
    await press('r')
    expect(placementField()).toHaveValue('33.69')

    await userEvent.click(placementField())
    await userEvent.tab()
    pressAt(roomCenter)

    expect(chimneys()[0]!.rotation).toBeCloseTo((skewDegrees * Math.PI) / 180, 12)
  })
})

describe('the placement angle field of the Chimney tool for an entry it cannot read', () => {
  const HINT = 'Enter an angle in degrees, such as 45'
  const ONE_DEGREE = Math.PI / 180

  it('keeps the angle of the last entry that read as an angle while an exponent is typed after it', async () => {
    const { moveTo, pressAt, ghostCorners, chimneys } = await mountArmed()
    moveTo(OPEN_FLOOR)
    await userEvent.clear(placementField())
    await userEvent.type(placementField(), '1')
    expect(ghostCorners()).toEqual(stackTurnedAt(OPEN_FLOOR, ONE_DEGREE))

    await userEvent.type(placementField(), 'e3')

    expect(ghostCorners()).toEqual(stackTurnedAt(OPEN_FLOOR, ONE_DEGREE))
    pressAt(OPEN_FLOOR)
    expect(chimneys()[0]!.rotation).toBeCloseTo(ONE_DEGREE, 9)
  })

  it.each([
    ['letters', 'abc'],
    ['a comma for the point', '4,5'],
    ['nothing, after 45 is erased', ''],
  ])('shows the hint with the invalid mark and keeps the text for %s', async (_name, entry) => {
    const { moveTo } = await mountArmed()
    moveTo(OPEN_FLOOR)
    await userEvent.clear(placementField())
    await userEvent.type(placementField(), '45')
    await userEvent.clear(placementField())
    if (entry !== '') await userEvent.type(placementField(), entry)

    await userEvent.tab()

    expect(screen.getByText(HINT)).toBeInTheDocument()
    expect(placementField()).toHaveAttribute('aria-invalid', 'true')
    expect(placementField()).toHaveValue(entry)
  })

  it('reads the angle that R turns to, with no hint and no invalid mark, once the focus has left', async () => {
    const { moveTo } = await mountArmed()
    moveTo(OPEN_FLOOR)
    await enterAngle('abc')
    expect(screen.getByText(HINT)).toBeInTheDocument()
    act(() => (document.activeElement as HTMLElement).blur())

    await press('r')

    expect(placementField()).toHaveValue('90')
    expect(screen.queryByText(HINT)).not.toBeInTheDocument()
    expect(placementField()).not.toHaveAttribute('aria-invalid', 'true')
  })
})
