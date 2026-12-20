import { act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import {
  activeToolName,
  addStepsButton,
  frontPorch,
  frontPorchWithEveryOpenSideTaken,
  mountSelectedPorch,
} from './porch-steps-test-support'

describe('"Add steps" from the keyboard', () => {
  it.each([
    ['Enter', '{Enter}'],
    ['Space', ' '],
  ])('adds a flight at once when %s presses it, and arms no tool', async (_key, keys) => {
    const { dispatched, storedPorch, session } = mountSelectedPorch()
    const flightsBefore = frontPorch().steps.length
    act(() => addStepsButton().focus())

    await userEvent.keyboard(keys)

    expect(storedPorch()?.steps).toHaveLength(flightsBefore + 1)
    expect(dispatched().map((command) => command.type)).toEqual(['floor/add-porch-steps'])
    expect(activeToolName()).toBe('Select')
    expect(session.canUndo()).toBe(true)
  })
})

describe('"Add steps" with every open side taken', () => {
  it('stays unavailable with its reason, and a pointer click arms nothing', async () => {
    const { dispatched, storedPorch } = mountSelectedPorch(frontPorchWithEveryOpenSideTaken())
    const stepsBefore = storedPorch()?.steps

    await userEvent.click(addStepsButton())

    expect(addStepsButton()).toHaveAttribute('aria-disabled', 'true')
    expect(addStepsButton()).toHaveAccessibleDescription('Every open side has steps')
    expect(dispatched()).toEqual([])
    expect(storedPorch()?.steps).toStrictEqual(stepsBefore)
    expect(activeToolName()).toBe('Select')
    expect(liveRegionText()).not.toBe('Click an open side of the porch to add steps')
  })
})
