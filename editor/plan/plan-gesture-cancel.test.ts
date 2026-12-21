import { describe, expect, it } from 'vitest'
import { facts, lastInputs, planPointOf, run } from './plan-gesture-test-support'

const MOUSE_THRESHOLD_PX = 4
const PRESS_AT = 100
const PAST_THRESHOLD = PRESS_AT + MOUSE_THRESHOLD_PX * 5
const CANCELLED = [{ type: 'cancel', cause: 'pointer-cancel' }]

describe.each([
  ['a pointer cancel', 'cancel'],
  ['a lost capture', 'lost-capture'],
] as const)('%s during a press', (_name, phase) => {
  it('ends a press that is already a drag with one cancel', () => {
    expect(
      lastInputs([
        facts('down', PRESS_AT),
        facts('move', PAST_THRESHOLD),
        facts(phase, PAST_THRESHOLD),
      ]),
    ).toEqual(CANCELLED)
  })

  it('ends a press that has not yet become a drag', () => {
    expect(lastInputs([facts('down', PRESS_AT), facts(phase, PRESS_AT)])).toEqual(CANCELLED)
  })

  it('leaves the recognizer idle, so a later release and move are not a drag', () => {
    const { inputs } = run([
      facts('down', PRESS_AT),
      facts('move', PAST_THRESHOLD),
      facts(phase, PAST_THRESHOLD),
      facts('move', PAST_THRESHOLD + 50),
      facts('up', PAST_THRESHOLD + 50),
    ])

    expect(inputs[3]).toEqual([{ type: 'move', at: planPointOf(PAST_THRESHOLD + 50, 0) }])
    expect(inputs[4]).toEqual([])
  })

  it('lets the next press start fresh, as a click when it does not travel', () => {
    const { inputs } = run([
      facts('down', PRESS_AT),
      facts('move', PAST_THRESHOLD),
      facts(phase, PAST_THRESHOLD),
      facts('down', 300),
      facts('up', 300),
    ])

    expect(inputs[3]).toEqual([{ type: 'press', at: planPointOf(300, 0) }])
    expect(inputs[4]).toEqual([{ type: 'release', at: planPointOf(300, 0), dragged: false }])
  })

  it('is ignored when it comes from a pointer that is not the one pressed', () => {
    const other = facts(phase, PAST_THRESHOLD, { pointerId: 2 })

    expect(lastInputs([facts('down', PRESS_AT), other])).toEqual([])
  })
})

describe('a pointer cancel or a lost capture with no press', () => {
  it.each(['cancel', 'lost-capture'] as const)('sends nothing for %s', (phase) => {
    expect(lastInputs([facts(phase, PRESS_AT)])).toEqual([])
  })

  it('sends nothing for the lost capture that follows the release of a drag', () => {
    const { inputs } = run([
      facts('down', PRESS_AT),
      facts('move', PAST_THRESHOLD),
      facts('up', PAST_THRESHOLD),
      facts('lost-capture', PAST_THRESHOLD),
    ])

    expect(inputs[3]).toEqual([])
  })
})
