import { describe, it, expect, afterEach, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { EditorSessionProvider } from '../../../bridge'
import { porchContextOf } from '../../../core'
import { porchWithFlightOnEveryOpenSide } from '../../../core/porch/porch-samples-test-support'
import { createEditorSession } from '../../../session/testing'
import { projectWithPorches } from './porch-inspector-test-support'
import { PorchStepsList, type PorchStepsListProps } from './porch-steps-list'

afterEach(cleanup)

// Enter and Space click a button with no click count.
const KEYBOARD_CLICK = { detail: 0 }

function renderList(canAdd: boolean, placement: Partial<PorchStepsListProps> = {}) {
  const porch = porchWithFlightOnEveryOpenSide()
  const project = projectWithPorches([porch])
  const props: PorchStepsListProps = {
    porch,
    context: porchContextOf(project, project.floors[0]!),
    units: 'metric',
    northBearing: undefined,
    riserHeight: 187.5,
    canAdd,
    onCommitSteps: vi.fn(),
    onRemove: vi.fn(),
    onPressSteps: vi.fn(),
    ...placement,
  }
  render(
    <EditorSessionProvider session={createEditorSession(project)}>
      <PorchStepsList {...props} />
    </EditorSessionProvider>,
  )
  return props
}

function addSteps(): HTMLElement {
  return screen.getByRole('button', { name: 'Add steps' })
}

describe('PorchStepsList add button', () => {
  it('arms nothing when the unavailable "Add steps" is pressed', async () => {
    const onArmPlacement = vi.fn()
    renderList(false, { onArmPlacement, placementArmed: false })
    await userEvent.click(addSteps())
    expect(onArmPlacement).not.toHaveBeenCalled()
  })

  it('arms the placement from the keyboard once when the available "Add steps" gets Enter', async () => {
    const onArmFromKeyboard = vi.fn()
    renderList(true, { onArmPlacement: vi.fn(), onArmFromKeyboard, placementArmed: false })
    act(() => addSteps().focus())
    await userEvent.keyboard('{Enter}')
    expect(onArmFromKeyboard).toHaveBeenCalledTimes(1)
  })

  it('arms nothing on a keyboard click that reaches the pressed "Add steps" while the placement is armed', () => {
    const onArmPlacement = vi.fn()
    renderList(true, { onArmPlacement, placementArmed: true })
    fireEvent.click(addSteps(), KEYBOARD_CLICK)
    expect(onArmPlacement).not.toHaveBeenCalled()
  })

  it('changes no flight when a list with no placement gets Enter or a pointer click on "Add steps"', async () => {
    const { onCommitSteps, onRemove } = renderList(true)
    act(() => addSteps().focus())
    await userEvent.keyboard('{Enter}')
    await userEvent.click(addSteps())
    expect(onCommitSteps).not.toHaveBeenCalled()
    expect(onRemove).not.toHaveBeenCalled()
    expect(addSteps()).not.toHaveAttribute('aria-pressed')
  })
})

describe('PorchStepsList reason for no room', () => {
  const BESIDE_A_BAY = 'No open edge has room for steps beside a bay window'

  it('describes the unavailable "Add steps" with the reason it is given', () => {
    renderList(false, { noRoomReason: BESIDE_A_BAY })

    expect(addSteps()).toHaveAccessibleDescription(BESIDE_A_BAY)
  })

  it('says nothing of the reason while "Add steps" is available', () => {
    renderList(true, { noRoomReason: BESIDE_A_BAY })

    expect(screen.queryByText(BESIDE_A_BAY)).toBeNull()
  })
})

describe('PorchStepsList flight material', () => {
  it('presses the whole list, with the material chosen on that flight only', async () => {
    const { porch, onPressSteps, onCommitSteps, onRemove } = renderList(true)
    const east = within(screen.getByRole('group', { name: 'East steps' }))

    await userEvent.selectOptions(east.getByRole('combobox', { name: 'Material' }), 'Masonry')

    expect(onPressSteps).toHaveBeenCalledExactlyOnceWith(
      porch.steps.map((flight) =>
        flight.edgeId === 'east' ? { ...flight, material: 'masonry' } : flight,
      ),
    )
    expect(onCommitSteps).not.toHaveBeenCalled()
    expect(onRemove).not.toHaveBeenCalled()
  })
})
