import { waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { pressEscape } from '../roof/roof-tool-plan-test-support'
import { activeToolName, clickAddSteps, mountSelectedPorch } from './porch-steps-test-support'

describe('Escape while the placement is armed', () => {
  it('returns to Select with one press and adds nothing', async () => {
    const { dispatched, storedPorch, porch } = mountSelectedPorch()
    await clickAddSteps()
    expect(activeToolName()).toBe('Add steps')

    await pressEscape()

    await waitFor(() => expect(activeToolName()).toBe('Select'))
    expect(dispatched()).toEqual([])
    expect(storedPorch()).toStrictEqual(porch)
  })
})
