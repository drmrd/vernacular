import { act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { PORCH_KIND_ID } from '../../../core'
import type { ViewMode } from '../../viewport/view-mode'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import {
  activeToolName,
  addStepsButton,
  frontPorch,
  mountSelectedPorch,
  switchToView,
} from './porch-steps-test-support'

describe('Enter or Space on "Add steps" while the plan shows and nothing is armed', () => {
  it.each<{ key: string; keys: string; mode: ViewMode }>([
    { key: 'Enter', keys: '{Enter}', mode: 'plan' },
    { key: 'Space', keys: ' ', mode: 'plan' },
    { key: 'Enter', keys: '{Enter}', mode: 'split' },
    { key: 'Space', keys: ' ', mode: 'split' },
  ])(
    '$key says "Steps added" in the $mode view, as the other ways of adding a flight do',
    async ({ keys, mode }) => {
      const { dispatched, storedPorch, selection, porch } = mountSelectedPorch()
      const flightsBefore = frontPorch().steps.length
      await switchToView(mode)
      act(() => addStepsButton().focus())

      await userEvent.keyboard(keys)

      expect(dispatched().map((command) => command.type)).toEqual(['floor/add-porch-steps'])
      expect(storedPorch()?.steps).toHaveLength(flightsBefore + 1)
      expect(activeToolName()).toBe('Select')
      expect(liveRegionText()).toBe('Steps added')
      expect(selection.getSelectedElements()).toEqual([{ kind: PORCH_KIND_ID, id: porch.id }])
    },
  )
})
