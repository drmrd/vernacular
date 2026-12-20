import { act, screen } from '@testing-library/react'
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
import { frontPorchWithNoRoomForAFlight } from './porch-steps-room-test-support'

const ARMED_SENTENCE = 'Click an open side of the porch to add steps'

describe('"Add steps" pressed with the pointer', () => {
  it('dispatches nothing and tells the user to click an open side', async () => {
    const { dispatched, storedPorch, session } = mountSelectedPorch()
    const porchBefore = storedPorch()

    await clickAddSteps()

    expect(dispatched()).toEqual([])
    expect(storedPorch()).toStrictEqual(porchBefore)
    expect(session.canUndo()).toBe(false)
    expect(liveRegionText()).toBe(ARMED_SENTENCE)
  })

  it('arms the placement, which the status bar calls "Add steps" and the tools panel has no chip for', async () => {
    mountSelectedPorch()

    await clickAddSteps()

    expect(activeToolName()).toBe('Add steps')
    expect(screen.queryByRole('radio', { name: 'Add steps' })).toBeNull()
  })

  it('keeps the porch selected, with its inspector and its option in the overlay', async () => {
    const { selection, porch } = mountSelectedPorch()

    await clickAddSteps()

    expect(activeToolName()).toBe('Add steps')
    expect(selection.getSelectedElements()).toEqual([{ kind: PORCH_KIND_ID, id: porch.id }])
    expect(addStepsButton()).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /^Porch 1/ })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })
})

describe('choosing another tool while the placement is armed', () => {
  it.each(['Select', 'Wall'])(
    'leaves no sentence, mark, outline, or command of the placement after %s',
    async (chip) => {
      const { dispatched } = mountSelectedPorch()
      await clickAddSteps()
      expect(activeToolName()).toBe('Add steps')

      await userEvent.click(screen.getByRole('radio', { name: chip }))

      expect(activeToolName()).toBe(chip)
      expect(liveRegionText()).not.toContain('open side')
      expect(screen.queryByTestId('plan-tool-mark')).toBeNull()
      expect(screen.queryByTestId('plan-tool-outline')).toBeNull()
      expect(dispatched()).toEqual([])
    },
  )

  it('keeps the porch selected under Select, with no candidate left on the plan', async () => {
    const { selection, porch } = mountSelectedPorch()
    await clickAddSteps()
    expect(activeToolName()).toBe('Add steps')

    await userEvent.click(screen.getByRole('radio', { name: 'Select' }))

    expect(screen.queryByTestId('plan-authoring-candidate')).toBeNull()
    expect(selection.getSelectedElements()).toEqual([{ kind: PORCH_KIND_ID, id: porch.id }])
  })

  it('drops the selection under Wall, as arming Wall from Select does', async () => {
    const { selection } = mountSelectedPorch()
    await clickAddSteps()
    expect(activeToolName()).toBe('Add steps')

    await userEvent.click(screen.getByRole('radio', { name: 'Wall' }))

    expect(selection.getSelectedElements()).toEqual([])
  })

  it('adds no flight to a press on an open side afterwards', async () => {
    const { dispatched, pressAt } = mountSelectedPorch()
    await clickAddSteps()
    expect(activeToolName()).toBe('Add steps')
    await userEvent.click(screen.getByRole('radio', { name: 'Select' }))
    const before = dispatched().length

    pressAt({ x: 1000, y: -1300 })

    expect(
      dispatched()
        .slice(before)
        .map((command) => command.type),
    ).not.toContain('floor/add-porch-steps')
  })
})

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

describe('"Add steps" with no open side that has room', () => {
  it('stays unavailable with its reason, and a pointer click arms nothing', async () => {
    const { dispatched, storedPorch } = mountSelectedPorch(frontPorchWithNoRoomForAFlight())
    const stepsBefore = storedPorch()?.steps

    await userEvent.click(addStepsButton())

    expect(addStepsButton()).toHaveAttribute('aria-disabled', 'true')
    expect(addStepsButton()).toHaveAccessibleDescription('No open side has room for steps')
    expect(dispatched()).toEqual([])
    expect(storedPorch()?.steps).toStrictEqual(stepsBefore)
    expect(activeToolName()).toBe('Select')
    expect(liveRegionText()).not.toBe(ARMED_SENTENCE)
  })
})
