import { describe, expect, it } from 'vitest'
import { PORCH_KIND_ID } from '../../../core'
import type { ViewMode } from '../../viewport/view-mode'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import {
  activeToolName,
  addStepsButton,
  clickAddSteps,
  mountSelectedPorch,
  switchToView,
} from './porch-steps-test-support'

const ARMED_SENTENCE = 'Click an open side of the porch to add steps'

describe('"Add steps" pressed with the pointer while the plan shows', () => {
  it.each<ViewMode>(['plan', 'split'])(
    'arms the placement and adds nothing in the %s view',
    async (mode) => {
      const { dispatched, storedPorch, porch } = mountSelectedPorch()
      await switchToView(mode)

      await clickAddSteps()

      expect(activeToolName()).toBe('Add steps')
      expect(liveRegionText()).toBe(ARMED_SENTENCE)
      expect(dispatched()).toEqual([])
      expect(storedPorch()).toStrictEqual(porch)
    },
  )

  it('arms again once the plan is back after the 3D-only view', async () => {
    mountSelectedPorch()
    await switchToView('preview')
    await switchToView('plan')

    await clickAddSteps()

    expect(activeToolName()).toBe('Add steps')
  })
})

describe('"Add steps" pressed with the pointer in the 3D-only view', () => {
  it('keeps the porch selected, with its inspector', async () => {
    const { selection, porch } = mountSelectedPorch()
    await switchToView('preview')

    await clickAddSteps()

    expect(selection.getSelectedElements()).toEqual([{ kind: PORCH_KIND_ID, id: porch.id }])
    expect(addStepsButton()).toBeInTheDocument()
  })
})
