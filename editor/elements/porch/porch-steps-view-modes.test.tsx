import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PORCH_KIND_ID } from '../../../core'
import type { ViewMode } from '../../viewport/view-mode'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import { EAST_OUT } from './porch-tool-test-support'
import {
  activeToolName,
  addStepsButton,
  clickAddSteps,
  frontPorch,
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

describe('a press on an open side while the placement is armed and only the plan shows', () => {
  it('adds one flight under the press and returns to Select', async () => {
    const { pressAt, dispatched, storedPorch, porch } = mountSelectedPorch()
    await switchToView('plan')
    await clickAddSteps()

    pressAt({ x: 2000, y: EAST_OUT.y })

    expect(dispatched().map((command) => command.type)).toEqual(['floor/add-porch-steps'])
    expect(storedPorch()?.steps).toHaveLength(porch.steps.length + 1)
    expect(activeToolName()).toBe('Select')
  })
})

describe('"Add steps" pressed with the pointer in the 3D-only view', () => {
  it('adds the flight at once with one command, and arms no tool', async () => {
    const { dispatched, storedPorch, session } = mountSelectedPorch()
    const flightsBefore = frontPorch().steps.length
    await switchToView('preview')

    await clickAddSteps()

    expect(dispatched().map((command) => command.type)).toEqual(['floor/add-porch-steps'])
    expect(storedPorch()?.steps).toHaveLength(flightsBefore + 1)
    expect(activeToolName()).toBe('Select')
    expect(session.canUndo()).toBe(true)
  })

  it('keeps the porch selected, with its inspector', async () => {
    const { selection, porch } = mountSelectedPorch()
    await switchToView('preview')

    await clickAddSteps()

    expect(selection.getSelectedElements()).toEqual([{ kind: PORCH_KIND_ID, id: porch.id }])
    expect(addStepsButton()).toBeInTheDocument()
  })
})

describe('changing to the 3D-only view while the placement is armed', () => {
  it('returns to Select, keeps the porch selected, and adds nothing', async () => {
    const { dispatched, selection, storedPorch, porch } = mountSelectedPorch()
    await clickAddSteps()
    expect(activeToolName()).toBe('Add steps')

    await switchToView('preview')

    await waitFor(() => expect(activeToolName()).toBe('Select'))
    expect(selection.getSelectedElements()).toEqual([{ kind: PORCH_KIND_ID, id: porch.id }])
    expect(screen.getByRole('button', { name: 'Add steps' })).toBeInTheDocument()
    expect(dispatched()).toEqual([])
    expect(storedPorch()).toStrictEqual(porch)
  })

  it('leaves the tool on Select when the plan shows again', async () => {
    mountSelectedPorch()
    await clickAddSteps()
    await switchToView('preview')
    await waitFor(() => expect(activeToolName()).toBe('Select'))

    await switchToView('plan')

    expect(activeToolName()).toBe('Select')
  })
})
