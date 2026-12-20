import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  armChimneyTool,
  liveRegionText,
  press,
} from '../elements/chimney/chimney-tool-test-support'
import { OPEN_FLOOR, STACK_ID, mountStory, stackOf } from './selection-turn-test-support'

afterEach(cleanup)

const SECOND_PLACE = { x: 5000, y: 3000 }

describe('what the live region says after R turns the selected stack', () => {
  it('says the second angle after a second R', async () => {
    const story = mountStory({ stacks: [stackOf(STACK_ID, OPEN_FLOOR, 0)] })
    story.select(STACK_ID)

    await press('r')
    await press('r')

    expect(liveRegionText()).toBe('Angle 180 degrees')
  })

  it('says "Chimney placed" for a stack placed with the Chimney tool after a turn under Select', async () => {
    const story = mountStory({ stacks: [stackOf(STACK_ID, OPEN_FLOOR, 0)] })
    story.select(STACK_ID)
    await press('r')
    await armChimneyTool()

    story.pressAt(SECOND_PLACE)

    expect(story.session.getProject().chimneys).toHaveLength(2)
    expect(liveRegionText()).toBe('Chimney placed')
  })
})
