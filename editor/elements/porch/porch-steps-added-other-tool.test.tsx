import { act, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { PORCH_KIND_ID } from '../../../core'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import { activeToolName, addStepsButton, mountSelectedPorch } from './porch-steps-test-support'
import { armPorchTool } from './porch-tool-test-support'

afterEach(cleanup)

describe('Enter on "Add steps" while the Porch tool is armed with a porch selected, as after each porch it placed', () => {
  it('arms the placement in place of the Porch tool, adds nothing, and keeps the porch selected', async () => {
    const { dispatched, storedPorch, selection, porch } = mountSelectedPorch()
    await armPorchTool()
    act(() => selection.setSelection([{ kind: PORCH_KIND_ID, id: porch.id }]))
    expect(activeToolName()).toBe('Porch')
    act(() => addStepsButton().focus())

    await userEvent.keyboard('{Enter}')

    expect(dispatched()).toEqual([])
    expect(storedPorch()).toStrictEqual(porch)
    expect(activeToolName()).toBe('Add steps')
    expect(liveRegionText()).toMatch(/ ready\. Arrow keys move them, Enter adds them/)
    expect(selection.getSelectedElements()).toEqual([{ kind: PORCH_KIND_ID, id: porch.id }])
  })
})
