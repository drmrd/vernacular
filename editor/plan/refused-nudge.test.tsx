import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_CHIMNEY_WIDTH_MM } from '../../core'
import { liveRegionText, press } from '../elements/chimney/chimney-tool-test-support'
import { planNotice } from '../elements/roof/roof-tool-test-support'
import {
  OPEN_FLOOR,
  OTHER_STACK_ID,
  STACK_ID,
  mountStory,
  stackOf,
} from './selection-turn-test-support'

afterEach(cleanup)

const CUTS_INTO_A_STACK = 'The chimney would cut into another chimney'

/** Two stacks side by side with their sides touching, the eastern one selected. */
function mountTouchingStacks() {
  const east = { x: OPEN_FLOOR.x + DEFAULT_CHIMNEY_WIDTH_MM, y: OPEN_FLOOR.y }
  const story = mountStory({
    stacks: [stackOf(STACK_ID, OPEN_FLOOR, 0), stackOf(OTHER_STACK_ID, east, 0)],
  })
  story.select(OTHER_STACK_ID)
  return { ...story, east }
}

describe('an arrow key that would nudge a stack into another', () => {
  it.each([
    ['an arrow key', {}],
    ['Shift and an arrow key', { shiftKey: true }],
  ])('shows and speaks the sentence of the rule after %s', async (_name, modifiers) => {
    const story = mountTouchingStacks()

    await press('ArrowLeft', 1, modifiers)

    expect(story.positionOf(OTHER_STACK_ID)).toEqual(story.east)
    expect(story.session.canUndo()).toBe(false)
    expect(planNotice()).toBe(CUTS_INTO_A_STACK)
    expect(liveRegionText()).toBe(CUTS_INTO_A_STACK)
  })

  it('takes the sentence away at the next nudge that is allowed', async () => {
    const story = mountTouchingStacks()
    await press('ArrowLeft')
    expect(planNotice()).toBe(CUTS_INTO_A_STACK)

    await press('ArrowRight')

    expect(story.positionOf(OTHER_STACK_ID).x).toBeGreaterThan(story.east.x)
    expect(planNotice()).toBeNull()
  })
})
