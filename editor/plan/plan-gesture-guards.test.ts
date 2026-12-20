import { describe, expect, it } from 'vitest'
import { facts, lastInputs, planPointOf, run } from './plan-gesture-test-support'

const SECONDARY_BUTTON = 2
const MIDDLE_BUTTON = 1
const MOUSE_THRESHOLD_PX = 4
const PRESS_AT = 100
const SECOND_POINTER = { pointerId: 2 }

describe('a press with a button that is not the primary one', () => {
  it.each([SECONDARY_BUTTON, MIDDLE_BUTTON])('starts nothing for button %i', (button) => {
    const { inputs } = run([
      facts('down', PRESS_AT, { button }),
      facts('move', PRESS_AT + MOUSE_THRESHOLD_PX * 5),
      facts('up', PRESS_AT + MOUSE_THRESHOLD_PX * 5, { button }),
    ])

    expect(inputs[0]).toEqual([])
    expect(inputs[1]?.map((input) => input.type)).not.toContain('drag')
    expect(inputs[2]).toEqual([])
  })

  it('leaves the recognizer ready for a primary press that follows', () => {
    const { inputs } = run([
      facts('down', PRESS_AT, { button: SECONDARY_BUTTON }),
      facts('up', PRESS_AT, { button: SECONDARY_BUTTON }),
      facts('down', PRESS_AT),
    ])

    expect(inputs[2]).toEqual([{ type: 'press', at: planPointOf(PRESS_AT, 0) }])
  })
})

describe('a second pointer during a press', () => {
  const firstPress = facts('down', PRESS_AT)

  it('does not start a press of its own', () => {
    expect(lastInputs([firstPress, facts('down', 300, SECOND_POINTER)])).toEqual([])
  })

  it('sends nothing for its moves, even far past the threshold', () => {
    expect(lastInputs([firstPress, facts('move', 900, SECOND_POINTER)])).toEqual([])
  })

  it('does not release the press of the first pointer when it lifts', () => {
    expect(lastInputs([firstPress, facts('up', 300, SECOND_POINTER)])).toEqual([])
  })

  it('leaves the first press a click when only the second pointer travelled', () => {
    const { inputs } = run([
      firstPress,
      facts('down', 300, SECOND_POINTER),
      facts('move', 900, SECOND_POINTER),
      facts('up', PRESS_AT),
    ])

    expect(inputs[3]).toEqual([{ type: 'release', at: planPointOf(PRESS_AT, 0), dragged: false }])
  })

  it('lets the first pointer go on dragging while the second one is down', () => {
    const at = PRESS_AT + MOUSE_THRESHOLD_PX

    expect(lastInputs([firstPress, facts('down', 300, SECOND_POINTER), facts('move', at)])).toEqual(
      [{ type: 'drag', from: planPointOf(PRESS_AT, 0), at: planPointOf(at, 0) }],
    )
  })

  it('can start its own press once the first pointer has released', () => {
    const { inputs } = run([firstPress, facts('up', PRESS_AT), facts('down', 300, SECOND_POINTER)])

    expect(inputs[2]).toEqual([{ type: 'press', at: planPointOf(300, 0) }])
  })
})
