import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { press } from '../elements/chimney/chimney-tool-test-support'
import {
  OPEN_FLOOR,
  OTHER_STACK_ID,
  PRECISION,
  QUARTER_TURN,
  STACK_ID,
  mountStory,
  stackOf,
} from './selection-turn-test-support'

afterEach(cleanup)

const NUDGE_MM = 100
const BESIDE_FIRST = { x: 5000, y: 3000 }

describe('where a run of turns by R ends', () => {
  it('ends the run at a turn of another stack, so turning one, another, and the first again is three undo steps', async () => {
    const story = mountStory({
      stacks: [stackOf(STACK_ID, OPEN_FLOOR, 0), stackOf(OTHER_STACK_ID, BESIDE_FIRST, 0)],
    })
    story.select(STACK_ID)
    await press('r')
    story.select(OTHER_STACK_ID)
    await press('r')
    story.select(STACK_ID)
    await press('r')
    expect(story.rotationOf(STACK_ID)).toBeCloseTo(2 * QUARTER_TURN, PRECISION)

    act(() => story.session.undo())
    expect(story.rotationOf(STACK_ID)).toBeCloseTo(QUARTER_TURN, PRECISION)
    expect(story.rotationOf(OTHER_STACK_ID)).toBeCloseTo(QUARTER_TURN, PRECISION)
    act(() => story.session.undo())
    expect(story.rotationOf(OTHER_STACK_ID)).toBe(0)
    act(() => story.session.undo())

    expect(story.rotationOf(STACK_ID)).toBe(0)
    expect(story.session.canUndo()).toBe(false)
  })

  it('ends the run at another edit between two turns, so a nudge between them leaves three undo steps', async () => {
    const story = mountStory({ stacks: [stackOf(STACK_ID, OPEN_FLOOR, 0)] })
    story.select(STACK_ID)
    await press('r')
    await press('ArrowRight')
    await press('r')
    expect(story.rotationOf(STACK_ID)).toBeCloseTo(2 * QUARTER_TURN, PRECISION)

    act(() => story.session.undo())
    expect(story.rotationOf(STACK_ID)).toBeCloseTo(QUARTER_TURN, PRECISION)
    expect(story.positionOf(STACK_ID).x).toBeCloseTo(OPEN_FLOOR.x + NUDGE_MM, PRECISION)
    act(() => story.session.undo())
    expect(story.positionOf(STACK_ID)).toEqual(OPEN_FLOOR)
    expect(story.rotationOf(STACK_ID)).toBeCloseTo(QUARTER_TURN, PRECISION)
    act(() => story.session.undo())

    expect(story.rotationOf(STACK_ID)).toBe(0)
    expect(story.session.canUndo()).toBe(false)
  })
})

describe('redo after a run of turns by R', () => {
  it.each([
    {
      when: 'R and then Shift+R',
      run: async () => {
        await press('r')
        await press('R', 1, { shiftKey: true })
      },
    },
    { when: 'four presses of R', run: () => press('r', 4) },
  ])('has nothing to redo after $when bring the stack back to its start', async ({ run }) => {
    const story = mountStory({ stacks: [stackOf(STACK_ID, OPEN_FLOOR, 0)] })
    story.select(STACK_ID)

    await run()

    expect(story.rotationOf(STACK_ID)).toBeCloseTo(0, PRECISION)
    expect(story.session.canRedo()).toBe(false)
    act(() => story.session.redo())
    expect(story.rotationOf(STACK_ID)).toBeCloseTo(0, PRECISION)
  })

  it('undoes and redoes a run that ends away from its start as one step', async () => {
    const story = mountStory({ stacks: [stackOf(STACK_ID, OPEN_FLOOR, 0)] })
    story.select(STACK_ID)
    await press('r', 2)
    await press('R', 1, { shiftKey: true })

    act(() => story.session.undo())
    expect(story.rotationOf(STACK_ID)).toBe(0)
    expect(story.session.canUndo()).toBe(false)
    act(() => story.session.redo())

    expect(story.rotationOf(STACK_ID)).toBeCloseTo(QUARTER_TURN, PRECISION)
    expect(story.session.canRedo()).toBe(false)
  })
})
