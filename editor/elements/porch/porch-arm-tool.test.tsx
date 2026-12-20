import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { PORCH_KIND_ID } from '../../../core'
import { inMillimeters, liveRegionText, pressEscape } from '../roof/roof-tool-plan-test-support'
import { planNotice } from '../roof/roof-tool-test-support'
import {
  ARM_ADDED,
  ARM_FIRST,
  ARM_SECOND,
  addArmButton,
  ARMED_SENTENCE,
  clickAddArm,
  DOES_NOT_TOUCH,
  FAR_FIRST,
  FAR_SECOND,
  JOINED_CORNERS,
  mountArmed,
  NARROW_FIRST,
  NARROW_SECOND,
  NO_FIT,
} from './porch-arm-tool-test-support'
import {
  activeToolName,
  addStepsButton,
  mountSelectedPorch,
  switchToView,
} from './porch-steps-test-support'
import { porchCorners } from './porch-tool-test-support'

describe('"Add arm" in the inspector of a selected porch', () => {
  it('is a button beside "Add steps"', () => {
    mountSelectedPorch()

    const buttons = screen.getAllByRole('button')
    const apart = buttons.indexOf(addStepsButton()) - buttons.indexOf(addArmButton())
    expect(Math.abs(apart)).toBe(1)
  })

  it('arms the placement with a click, which dispatches nothing and says to draw a rectangle', async () => {
    const { dispatched, storedPorch, session, porch } = mountSelectedPorch()

    await clickAddArm()

    expect(activeToolName()).toBe('Add arm')
    expect(screen.queryByRole('radio', { name: 'Add arm' })).toBeNull()
    expect(liveRegionText()).toBe(ARMED_SENTENCE)
    expect(dispatched()).toEqual([])
    expect(storedPorch()).toStrictEqual(porch)
    expect(session.canUndo()).toBe(false)
  })

  it('keeps the porch selected, with its inspector and its option in the overlay', async () => {
    const { selection, porch } = await mountArmed()

    expect(selection.getSelectedElements()).toEqual([{ kind: PORCH_KIND_ID, id: porch.id }])
    expect(addStepsButton()).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /^Porch 1/ })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })
})

describe('two presses that draw a rectangle on the porch while "Add arm" is armed', () => {
  it('dispatch one command that gives the porch the joined outline, with steps that fit it', async () => {
    const { pressAt, dispatched, storedPorch } = await mountArmed()

    pressAt(ARM_FIRST)
    pressAt(ARM_SECOND)

    expect(dispatched().map((command) => command.type)).toEqual(['floor/set-porch-outline'])
    const stored = storedPorch()!
    expect(inMillimeters(porchCorners(stored))).toEqual(inMillimeters([...JOINED_CORNERS]))
    const edgeIds = stored.outline.map((edge) => edge.id)
    for (const flight of stored.steps) expect(edgeIds).toContain(flight.edgeId)
  })

  it('announce "Arm added", keep the porch selected, and return to Select', async () => {
    const { pressAt, selection, porch } = await mountArmed()

    pressAt(ARM_FIRST)
    pressAt(ARM_SECOND)

    expect(liveRegionText()).toBe(ARM_ADDED)
    expect(activeToolName()).toBe('Select')
    expect(selection.getSelectedElements()).toEqual([{ kind: PORCH_KIND_ID, id: porch.id }])
    expect(planNotice()).toBeNull()
  })

  it('are one undo step, which gives back the porch as it was', async () => {
    const { pressAt, session, storedPorch, porch } = await mountArmed()
    pressAt(ARM_FIRST)
    pressAt(ARM_SECOND)

    act(() => session.undo())

    expect(storedPorch()).toStrictEqual(porch)
    expect(session.canUndo()).toBe(false)
  })

  it('work for touch taps, which arrive with no pointer move before them', async () => {
    const { tapAt, dispatched, storedPorch } = await mountArmed()

    tapAt(ARM_FIRST)
    tapAt(ARM_SECOND)

    expect(dispatched().map((command) => command.type)).toEqual(['floor/set-porch-outline'])
    expect(inMillimeters(porchCorners(storedPorch()!))).toEqual(inMillimeters([...JOINED_CORNERS]))
  })
})

describe('the rectangle of an arm in progress', () => {
  it('is drawn as the joined outline while the pointer moves from the first corner', async () => {
    const { pressAt, moveTo, outlineCorners } = await mountArmed()

    pressAt(ARM_FIRST)
    moveTo(ARM_SECOND)

    expect(inMillimeters(outlineCorners() ?? [])).toEqual(inMillimeters([...JOINED_CORNERS]))
  })
})

describe('two presses that no arm can be made of while "Add arm" is armed', () => {
  it('on a rectangle that does not touch the porch say so and keep the tool armed', async () => {
    const { pressAt, dispatched, storedPorch, porch } = await mountArmed()

    pressAt(FAR_FIRST)
    pressAt(FAR_SECOND)

    expect(planNotice()).toBe(DOES_NOT_TOUCH)
    expect(dispatched()).toEqual([])
    expect(storedPorch()).toStrictEqual(porch)
    expect(activeToolName()).toBe('Add arm')
  })

  it('on a rectangle that the rules refuse say no porch fits it and keep the tool armed', async () => {
    const { pressAt, dispatched, storedPorch, session, porch } = await mountArmed()

    pressAt(NARROW_FIRST)
    pressAt(NARROW_SECOND)

    expect(planNotice()).toBe(NO_FIT)
    expect(dispatched()).toEqual([])
    expect(storedPorch()).toStrictEqual(porch)
    expect(session.canUndo()).toBe(false)
    expect(activeToolName()).toBe('Add arm')
  })
})

describe('leaving the placement of an arm', () => {
  it('Escape returns to Select with the porch still selected and adds nothing', async () => {
    const { dispatched, selection, storedPorch, porch } = await mountArmed()

    await pressEscape()

    await waitFor(() => expect(activeToolName()).toBe('Select'))
    expect(dispatched()).toEqual([])
    expect(storedPorch()).toStrictEqual(porch)
    expect(selection.getSelectedElements()).toEqual([{ kind: PORCH_KIND_ID, id: porch.id }])
  })

  it('Escape after the first corner returns to Select and leaves no outline on the plan', async () => {
    const { pressAt, dispatched } = await mountArmed()
    pressAt(ARM_FIRST)

    await pressEscape()

    await waitFor(() => expect(activeToolName()).toBe('Select'))
    expect(screen.queryByTestId('plan-tool-outline')).toBeNull()
    expect(dispatched()).toEqual([])
  })

  it('choosing Select leaves the porch selected and no arm in the plan', async () => {
    const { dispatched, selection, porch } = await mountArmed()

    await userEvent.click(screen.getByRole('radio', { name: 'Select' }))

    expect(activeToolName()).toBe('Select')
    expect(selection.getSelectedElements()).toEqual([{ kind: PORCH_KIND_ID, id: porch.id }])
    expect(dispatched()).toEqual([])
  })

  it('ends when the selection is emptied', async () => {
    const { selection } = await mountArmed()

    act(() => selection.setSelection([]))

    await waitFor(() => expect(activeToolName()).toBe('Select'))
  })

  it('ends when only the 3D view is shown, and adds nothing', async () => {
    const { dispatched, storedPorch, porch } = await mountArmed()

    await switchToView('preview')

    await waitFor(() => expect(activeToolName()).toBe('Select'))
    expect(dispatched()).toEqual([])
    expect(storedPorch()).toStrictEqual(porch)
  })
})
