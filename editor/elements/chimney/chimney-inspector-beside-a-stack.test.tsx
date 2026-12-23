import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEG_TO_RAD } from '../../plan/angles'
import { installFakeClock } from '../../plan/live-field-test-support'
import { expectRefusal, press, textField, typeAndPause } from '../live-inspector-test-support'
import { projectWith, renderStackIn, stack } from './chimney-inspector-test-support'

installFakeClock()

const OVERLAP_SENTENCE = 'The chimney would cut into another chimney'

// The stack is 800 by 600 mm and stands at 90 degrees, so it reaches 300 mm to the right of its
// center. The second stack begins 50 mm further on: a turn of 5 degrees fits, and 45 degrees do not.
const SECOND_STACK = { ...stack(), id: 'c2', position: { x: 2750, y: 1500 }, rotation: 0 }
const STORED_DEGREES = '90'

function renderStackBesideAnother() {
  const { session } = renderStackIn(projectWith([stack(), SECOND_STACK]))
  return {
    session,
    shown: () => session.getProject().chimneys?.[0],
    committed: () => session.getCommittedProject().chimneys?.[0],
  }
}

/** The angle field after 85 degrees were accepted and 45 degrees were refused, in one edit. */
async function stackWithARefusedAngle() {
  const scene = renderStackBesideAnother()
  const input = textField('Angle (deg)')
  await typeAndPause(input, '85')
  await typeAndPause(input, '45')
  return { ...scene, input }
}

function expectNoRefusal(input: HTMLInputElement): void {
  expect(screen.queryByText(OVERLAP_SENTENCE)).not.toBeInTheDocument()
  expect(input).not.toHaveAttribute('aria-invalid', 'true')
}

describe('an angle that would turn a chimney into the stack beside it', () => {
  it('is refused at the field as a status, and the edit stays open at the last accepted angle', async () => {
    const { input, shown, committed } = await stackWithARefusedAngle()

    expectRefusal(input, OVERLAP_SENTENCE, 'status')
    expect(input).toHaveValue('45')
    expect(shown()?.rotation).toBe(85 * DEG_TO_RAD)
    expect(committed()).toStrictEqual(stack())
  })

  it('is refused as an alert on Enter, which leaves the edit open', async () => {
    const { input, shown, committed } = await stackWithARefusedAngle()

    await press('{Enter}')

    expectRefusal(input, OVERLAP_SENTENCE, 'alert')
    expect(input).toHaveValue('45')
    expect(shown()?.rotation).toBe(85 * DEG_TO_RAD)
    expect(committed()).toStrictEqual(stack())
  })

  it('loses its sentence and its mark at the next accepted angle', async () => {
    const { session, input, committed } = await stackWithARefusedAngle()
    expectRefusal(input, OVERLAP_SENTENCE, 'status')

    await typeAndPause(input, '95')
    expectNoRefusal(input)
    await press('{Enter}')

    expect(committed()?.rotation).toBe(95 * DEG_TO_RAD)
    session.undo()
    expect(committed()).toStrictEqual(stack())
    expect(session.canUndo()).toBe(false)
  })

  it('gives way to the old angle on Escape', async () => {
    const { session, input, shown } = await stackWithARefusedAngle()
    expectRefusal(input, OVERLAP_SENTENCE, 'status')

    await press('{Escape}')

    expectNoRefusal(input)
    expect(input).toHaveValue(STORED_DEGREES)
    expect(shown()).toStrictEqual(stack())
    expect(session.canUndo()).toBe(false)
  })
})

describe('a width or a depth that would grow a chimney into the stack beside it', () => {
  // At 90 degrees the depth reaches to the right, and at 0 degrees the width does.
  it.each([
    { label: 'Width', rotation: 0, width: 600, depth: 800, text: '0.75' },
    { label: 'Depth', rotation: stack().rotation, width: 800, depth: 600, text: '0.75' },
  ])('is refused at the $label field', async ({ label, text, ...sizes }) => {
    const chimney = { ...stack(), ...sizes }
    const { session } = renderStackIn(projectWith([chimney, SECOND_STACK]))
    const input = textField(label)

    await typeAndPause(input, text)

    expectRefusal(input, OVERLAP_SENTENCE, 'status')
    expect(session.getProject().chimneys?.[0]).toStrictEqual(chimney)
  })
})
