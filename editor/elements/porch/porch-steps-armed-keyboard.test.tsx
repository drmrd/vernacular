import { act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { PORCH_KIND_ID } from '../../../core'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import {
  activeToolName,
  addStepsButton,
  clickAddSteps,
  frontPorch,
  mountSelectedPorch,
} from './porch-steps-test-support'
import { ON_THE_SOUTH_SIDE } from './porch-steps-ghost-test-support'

const STEPS_ADDED = 'Steps added'

describe('Enter or Space on "Add steps" while the placement is armed', () => {
  it.each([
    ['Enter', '{Enter}'],
    ['Space', ' '],
  ])('%s adds a flight, says so, and returns to Select', async (_key, keys) => {
    const { dispatched, storedPorch, selection, porch, session, moveTo } = mountSelectedPorch()
    const flightsBefore = frontPorch().steps.length
    await clickAddSteps()
    expect(activeToolName()).toBe('Add steps')
    moveTo(ON_THE_SOUTH_SIDE)
    act(() => addStepsButton().focus())

    await userEvent.keyboard(keys)

    expect(dispatched().map((command) => command.type)).toEqual(['floor/add-porch-steps'])
    expect(storedPorch()?.steps).toHaveLength(flightsBefore + 1)
    expect(activeToolName()).toBe('Select')
    expect(liveRegionText()).toBe(STEPS_ADDED)
    expect(selection.getSelectedElements()).toEqual([{ kind: PORCH_KIND_ID, id: porch.id }])
    expect(session.canUndo()).toBe(true)
  })
})
