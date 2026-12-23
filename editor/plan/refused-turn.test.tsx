import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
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

/** A stack longer east to west than north to south, with the north side of it against another. */
function mountStackThatCannotTurn() {
  const long = { ...stackOf(STACK_ID, OPEN_FLOOR, 0), width: 900, depth: 400 }
  const beside = stackOf(OTHER_STACK_ID, { x: OPEN_FLOOR.x, y: OPEN_FLOOR.y + 505 }, 0)
  const story = mountStory({ stacks: [long, beside] })
  story.select(STACK_ID)
  return story
}

describe('a turn of a stack that a rule refuses', () => {
  it.each([
    ['R', 'r', {}],
    ['Shift+R', 'R', { shiftKey: true }],
  ])(
    'shows and speaks the sentence of the rule after %s, and no angle',
    async (_name, key, modifiers) => {
      const story = mountStackThatCannotTurn()

      await press(key, 1, modifiers)

      expect(story.rotationOf(STACK_ID)).toBe(0)
      expect(story.session.canUndo()).toBe(false)
      expect(liveRegionText()).toBe(CUTS_INTO_A_STACK)
      expect(planNotice()).toBe(CUTS_INTO_A_STACK)
    },
  )
})
