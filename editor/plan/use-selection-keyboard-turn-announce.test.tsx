import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import {
  armChimneyTool,
  liveRegionText,
  press,
} from '../elements/chimney/chimney-tool-test-support'
import { armRoofTool } from '../elements/roof/roof-tool-test-support'
import { OPEN_FLOOR, STACK_ID, mountStory, stackOf } from './selection-turn-test-support'

afterEach(cleanup)

type Story = ReturnType<typeof mountStory>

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

describe('the angle sentence after R under Select ends with what the user does next', () => {
  async function turnedStory() {
    const story = mountStory({ stacks: [stackOf(STACK_ID, OPEN_FLOOR, 0)] })
    story.select(STACK_ID)
    await press('r')
    expect(liveRegionText()).toBe('Angle 90 degrees')
    return story
  }

  it('gives way to the next selection', async () => {
    const story = await turnedStory()

    act(() => story.selection.setSelection([elementRefOf('wall:wall-0')]))

    expect(liveRegionText()).toMatch(/^Selected Wall/)
  })

  it('gives way to the cleared selection', async () => {
    const story = await turnedStory()

    act(() => story.selection.clear())

    expect(liveRegionText()).toBe('Selection cleared')
  })

  it.each([
    ['an undo of the turn', (story: Story) => act(() => story.session.undo())],
    [
      'a redo of the turn',
      (story: Story) => {
        act(() => story.session.undo())
        act(() => story.session.redo())
      },
    ],
  ])('no longer stands after %s', async (_name, change) => {
    const story = await turnedStory()

    change(story)

    expect(liveRegionText()).toMatch(/^Selected Chimney/)
  })

  it('no longer stands after a nudge of the stack', async () => {
    await turnedStory()

    await press('ArrowRight')

    expect(liveRegionText()).toMatch(/^Selected Chimney/)
  })

  it('no longer stands after an angle typed in the inspector', async () => {
    await turnedStory()
    const field = screen.getByLabelText('Angle (deg)')

    await userEvent.clear(field)
    await userEvent.type(field, '45{Enter}')

    expect(liveRegionText()).toMatch(/^Selected Chimney/)
  })
})

describe('an armed tool keeps its own sentence when the project changes under it', () => {
  it('keeps the candidate of the Roof tool after an undo of a turn made earlier under Select', async () => {
    const story = mountStory({ stacks: [stackOf(STACK_ID, OPEN_FLOOR, 0)] })
    story.select(STACK_ID)
    await press('r')
    await armRoofTool()
    act(() => (document.activeElement as HTMLElement).blur())
    await press('Enter')
    await press('ArrowRight')
    await press('ArrowUp')
    const saidByTheTool = liveRegionText()
    expect(saidByTheTool).toMatch(/^Candidate at /)

    act(() => story.session.undo())

    expect(liveRegionText()).toBe(saidByTheTool)
  })
})
