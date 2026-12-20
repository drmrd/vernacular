import { act, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { PORCH_KIND_ID } from '../../../core'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import {
  activeToolName,
  addStepsButton,
  frontPorch,
  mountSelectedPorch,
} from './porch-steps-test-support'
import { armPorchTool } from './porch-tool-test-support'

afterEach(cleanup)

describe('Enter on "Add steps" while the Porch tool is armed with a porch selected, as after each porch it placed', () => {
  it('adds a flight and says "Steps added", and the Porch tool stays armed', async () => {
    const { dispatched, storedPorch, selection, porch } = mountSelectedPorch()
    const flightsBefore = frontPorch().steps.length
    await armPorchTool()
    act(() => selection.setSelection([{ kind: PORCH_KIND_ID, id: porch.id }]))
    expect(activeToolName()).toBe('Porch')
    act(() => addStepsButton().focus())

    await userEvent.keyboard('{Enter}')

    expect(dispatched().map((command) => command.type)).toEqual(['floor/add-porch-steps'])
    expect(storedPorch()?.steps).toHaveLength(flightsBefore + 1)
    expect(liveRegionText()).toBe('Steps added')
    expect(activeToolName()).toBe('Porch')
    expect(selection.getSelectedElements()).toEqual([{ kind: PORCH_KIND_ID, id: porch.id }])
  })
})
