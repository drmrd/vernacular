import { describe, expect, it } from 'vitest'
import { facts, lastInputs, planPointOf, run } from './plan-gesture-test-support'

const MOUSE_THRESHOLD_PX = 4
const TOUCH_THRESHOLD_PX = 10

function press(pointerType = 'mouse') {
  return facts('down', 100, { pointerType })
}

describe('a press that stays under the drag threshold', () => {
  it('starts with a press input at the plan point of the press', () => {
    expect(lastInputs([press()])).toEqual([{ type: 'press', at: planPointOf(100, 0) }])
  })

  it('sends nothing for a move under the threshold, then releases as a click', () => {
    const { inputs } = run([
      press(),
      facts('move', 100 + MOUSE_THRESHOLD_PX - 1),
      facts('up', 100 + MOUSE_THRESHOLD_PX - 1),
    ])

    expect(inputs[1]).toEqual([])
    expect(inputs[2]).toEqual([
      { type: 'release', at: planPointOf(100 + MOUSE_THRESHOLD_PX - 1, 0), dragged: false },
    ])
  })
})

describe('a press that travels the threshold', () => {
  it('becomes a drag at the mouse threshold, with the plan point of the press in from', () => {
    const at = 100 + MOUSE_THRESHOLD_PX

    expect(lastInputs([press(), facts('move', at)])).toEqual([
      { type: 'drag', from: planPointOf(100, 0), at: planPointOf(at, 0) },
    ])
  })

  it('measures the travel in a straight line over both axes', () => {
    const diagonal = MOUSE_THRESHOLD_PX * 0.8
    const move = facts('move', 100 + diagonal, { canvas: { x: 100 + diagonal, y: diagonal } })

    expect(lastInputs([press(), move]).map((input) => input.type)).toEqual(['drag'])
  })

  it('measures the travel in canvas pixels, not in plan millimeters', () => {
    const farInThePlan = facts('move', 101, { at: { x: 90000, y: 90000 } })

    expect(lastInputs([press(), farInThePlan])).toEqual([])
  })

  it('keeps sending drags, and releases as a drag, after the press comes back to where it began', () => {
    const { inputs } = run([
      press(),
      facts('move', 100 + MOUSE_THRESHOLD_PX),
      facts('move', 100),
      facts('up', 100),
    ])

    expect(inputs[2]).toEqual([
      { type: 'drag', from: planPointOf(100, 0), at: planPointOf(100, 0) },
    ])
    expect(inputs[3]).toEqual([{ type: 'release', at: planPointOf(100, 0), dragged: true }])
  })

  it('counts a release past the threshold with no move before it as a drag', () => {
    const at = 100 + MOUSE_THRESHOLD_PX

    expect(lastInputs([press(), facts('up', at)])).toEqual([
      { type: 'release', at: planPointOf(at, 0), dragged: true },
    ])
  })
})

describe('the threshold by kind of pointer', () => {
  it.each(['touch', 'pen'])('is larger for %s, so the mouse distance is still a click', (kind) => {
    const between = 100 + TOUCH_THRESHOLD_PX - 1

    expect(lastInputs([press(kind), facts('move', between, { pointerType: kind })])).toEqual([])
  })

  it.each(['touch', 'pen'])('is reached by %s at its own distance', (kind) => {
    const at = 100 + TOUCH_THRESHOLD_PX

    expect(
      lastInputs([press(kind), facts('move', at, { pointerType: kind })]).map(
        (input) => input.type,
      ),
    ).toEqual(['drag'])
  })

  it.each(['', 'unknown'])('is the mouse threshold for the pointer type "%s"', (kind) => {
    const at = 100 + MOUSE_THRESHOLD_PX

    expect(
      lastInputs([press(kind), facts('move', at, { pointerType: kind })]).map(
        (input) => input.type,
      ),
    ).toEqual(['drag'])
  })
})

describe('a move with nothing held', () => {
  it('sends a move input at the plan point, and after a release too', () => {
    const { inputs } = run([facts('move', 50), press(), facts('up', 100), facts('move', 60)])

    expect(inputs[0]).toEqual([{ type: 'move', at: planPointOf(50, 0) }])
    expect(inputs[3]).toEqual([{ type: 'move', at: planPointOf(60, 0) }])
  })
})
