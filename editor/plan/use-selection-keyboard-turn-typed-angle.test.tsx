import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { press } from '../elements/chimney/chimney-tool-test-support'
import {
  OPEN_FLOOR,
  PRECISION,
  QUARTER_TURN,
  STACK_ID,
  mountStory,
  stackOf,
} from './selection-turn-test-support'

afterEach(cleanup)

const DEGREES_TO_RADIANS = Math.PI / 180
const FIRST_ANGLE_DEGREES = 20
const SECOND_ANGLE_DEGREES = 40
const TYPED_ANGLE_DEGREES = 33.69

async function typeAngle(degrees: number): Promise<void> {
  const field = screen.getByLabelText('Angle (deg)')
  await userEvent.clear(field)
  await userEvent.type(field, `${degrees}{Enter}`)
}

function leaveTheField(): void {
  act(() => (document.activeElement as HTMLElement).blur())
}

describe('undoing angles typed in the inspector of a selected stack', () => {
  it('takes back two typed angles in a row in two steps, the first giving back the first angle', async () => {
    const story = mountStory({ stacks: [stackOf(STACK_ID, OPEN_FLOOR, 0)] })
    story.select(STACK_ID)

    await typeAngle(FIRST_ANGLE_DEGREES)
    await typeAngle(SECOND_ANGLE_DEGREES)
    expect(story.rotationOf(STACK_ID)).toBeCloseTo(SECOND_ANGLE_DEGREES * DEGREES_TO_RADIANS)
    act(() => story.session.undo())
    expect(story.rotationOf(STACK_ID)).toBeCloseTo(FIRST_ANGLE_DEGREES * DEGREES_TO_RADIANS)
    act(() => story.session.undo())

    expect(story.rotationOf(STACK_ID)).toBe(0)
    expect(story.session.canUndo()).toBe(false)
  })
})

describe('undoing R after an angle typed in the inspector of a selected stack', () => {
  it('gives the typed angle back with one undo, and the first angle with a second', async () => {
    const story = mountStory({ stacks: [stackOf(STACK_ID, OPEN_FLOOR, 0)] })
    story.select(STACK_ID)
    await typeAngle(TYPED_ANGLE_DEGREES)
    leaveTheField()

    await press('r')
    expect(story.rotationOf(STACK_ID)).toBeCloseTo(QUARTER_TURN, PRECISION)
    act(() => story.session.undo())
    expect(story.rotationOf(STACK_ID)).toBeCloseTo(TYPED_ANGLE_DEGREES * DEGREES_TO_RADIANS)
    act(() => story.session.undo())

    expect(story.rotationOf(STACK_ID)).toBe(0)
    expect(story.session.canUndo()).toBe(false)
  })
})
