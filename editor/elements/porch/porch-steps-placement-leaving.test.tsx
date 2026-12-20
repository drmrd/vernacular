import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { PORCH_KIND_ID, WALL_KIND_ID } from '../../../core'
import { press, pressEscape } from '../roof/roof-tool-plan-test-support'
import { UPPER_FLOOR_ID } from '../roof/roof-tool-test-support'
import {
  activeToolName,
  addStepsButton,
  clickAddSteps,
  mountSelectedPorch,
  type MountSelectedPorchOptions,
} from './porch-steps-test-support'

async function mountArmed(options?: MountSelectedPorchOptions) {
  const mounted = mountSelectedPorch(undefined, options)
  await clickAddSteps()
  expect(activeToolName()).toBe('Add steps')
  return mounted
}

describe('Escape while the placement is armed', () => {
  it('returns to Select with one press and adds nothing', async () => {
    const { dispatched, storedPorch, porch } = await mountArmed()

    await pressEscape()

    await waitFor(() => expect(activeToolName()).toBe('Select'))
    expect(dispatched()).toEqual([])
    expect(storedPorch()).toStrictEqual(porch)
  })

  it('keeps the porch selected, with its inspector', async () => {
    const { selection, porch } = await mountArmed()

    await pressEscape()

    await waitFor(() => expect(activeToolName()).toBe('Select'))
    expect(selection.getSelectedElements()).toEqual([{ kind: PORCH_KIND_ID, id: porch.id }])
    expect(addStepsButton()).toBeInTheDocument()
  })
})

describe('Escape on a focused plan option while the placement is armed', () => {
  it('keeps the porch selected', async () => {
    const { selection, porch } = await mountArmed()
    act(() => screen.getByRole('option', { name: /^Porch 1/ }).focus())

    await userEvent.keyboard('{Escape}')

    await waitFor(() => expect(activeToolName()).toBe('Select'))
    expect(selection.getSelectedElements()).toEqual([{ kind: PORCH_KIND_ID, id: porch.id }])
  })
})

describe('Delete and Backspace while the placement is armed', () => {
  it.each(['Delete', 'Backspace'])('%s does not remove the porch', async (key) => {
    const { dispatched, storedPorch, selection, porch } = await mountArmed()

    await press(key)

    expect(dispatched()).toEqual([])
    expect(storedPorch()).toStrictEqual(porch)
    expect(selection.getSelectedElements()).toEqual([{ kind: PORCH_KIND_ID, id: porch.id }])
  })
})

describe('the placement when the selection stops being one porch', () => {
  it('ends when an undo removes the porch', async () => {
    const { session } = await mountArmed({ addedByCommand: true })

    act(() => session.undo())

    await waitFor(() => expect(activeToolName()).toBe('Select'))
  })

  it('ends when another floor becomes the active one', async () => {
    const { changeActiveFloor } = await mountArmed({ upperFloor: true })

    changeActiveFloor(UPPER_FLOOR_ID)

    await waitFor(() => expect(activeToolName()).toBe('Select'))
  })

  it('ends when the selection is emptied', async () => {
    const { selection } = await mountArmed()

    act(() => selection.setSelection([]))

    await waitFor(() => expect(activeToolName()).toBe('Select'))
  })

  it('ends when a second element joins the selection', async () => {
    const { selection, porch, dispatched } = await mountArmed()

    act(() =>
      selection.setSelection([
        { kind: PORCH_KIND_ID, id: porch.id },
        { kind: WALL_KIND_ID, id: 'wall-0' },
      ]),
    )

    await waitFor(() => expect(activeToolName()).toBe('Select'))
    expect(dispatched()).toEqual([])
  })
})
