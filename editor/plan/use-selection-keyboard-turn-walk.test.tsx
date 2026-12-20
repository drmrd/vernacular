import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { liveRegionText, press } from '../elements/chimney/chimney-tool-test-support'
import {
  OPEN_FLOOR,
  PRECISION,
  QUARTER_TURN,
  STACK_ID,
  mountStory,
  stackOf,
} from './selection-turn-test-support'

afterEach(cleanup)

function selectedStack() {
  const story = mountStory({ stacks: [stackOf(STACK_ID, OPEN_FLOOR, 0)] })
  story.select(STACK_ID)
  return story
}

describe('R with one stack selected, by the view and the camera mode', () => {
  it('turns the stack in the plan-only view, also when the 3D session still holds walk mode', async () => {
    const story = selectedStack()
    story.setCameraMode('walk')
    story.setViewMode('plan')

    await press('r')

    expect(story.rotationOf(STACK_ID)).toBeCloseTo(QUARTER_TURN, PRECISION)
    expect(liveRegionText()).toBe('Angle 90 degrees')
  })

  it('turns the stack in the split view when the camera is not in walk mode', async () => {
    const story = selectedStack()
    story.setViewMode('split')

    await press('r')

    expect(story.rotationOf(STACK_ID)).toBeCloseTo(QUARTER_TURN, PRECISION)
  })

  it('turns the stack again once the camera leaves walk mode in the split view', async () => {
    const story = selectedStack()
    story.setViewMode('split')
    story.setCameraMode('walk')
    story.setCameraMode('orbit')

    await press('r')

    expect(story.rotationOf(STACK_ID)).toBeCloseTo(QUARTER_TURN, PRECISION)
  })
})

describe('R in the split view while a walk runs in the 3D pane', () => {
  it('shuts the doors only and leaves the selected stack unturned', async () => {
    const story = selectedStack()
    story.setViewMode('split')
    story.setCameraMode('walk')
    const saidBefore = liveRegionText()

    await press('r')
    await press('R', 1, { shiftKey: true })

    expect(story.dispatched()).toEqual([])
    expect(story.rotationOf(STACK_ID)).toBe(0)
    expect(liveRegionText()).toBe(saidBefore)
  })
})
