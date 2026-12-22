import { describe, it, expect, afterEach, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { porchWithFlightOnEveryOpenSide } from '../../../core/porch/porch-samples-test-support'
import { PorchStepsList, type PorchStepsListProps } from './porch-steps-list'

afterEach(cleanup)

// Enter and Space click a button with no click count.
const KEYBOARD_CLICK = { detail: 0 }

function renderList(canAdd: boolean, placement: Partial<PorchStepsListProps> = {}) {
  const onAdd = vi.fn()
  const props: PorchStepsListProps = {
    porch: porchWithFlightOnEveryOpenSide(),
    units: 'metric',
    northBearing: undefined,
    noRisers: false,
    canAdd,
    onCommitSteps: vi.fn(),
    onRemove: vi.fn(),
    onAdd,
    ...placement,
  }
  render(<PorchStepsList {...props} />)
  return onAdd
}

describe('PorchStepsList add button', () => {
  it('does not call onAdd when the unavailable "Add steps" is pressed', async () => {
    const onAdd = renderList(false)
    await userEvent.click(screen.getByRole('button', { name: 'Add steps' }))
    expect(onAdd).not.toHaveBeenCalled()
  })

  it('calls onAdd once when the available "Add steps" is activated with the Enter key', async () => {
    const onAdd = renderList(true)
    act(() => screen.getByRole('button', { name: 'Add steps' }).focus())
    await userEvent.keyboard('{Enter}')
    expect(onAdd).toHaveBeenCalledTimes(1)
  })

  it('does not add at once on a keyboard click that reaches the pressed "Add steps" while the placement is armed', () => {
    const onAdd = renderList(true, { onArmPlacement: vi.fn(), placementArmed: true })
    fireEvent.click(screen.getByRole('button', { name: 'Add steps' }), KEYBOARD_CLICK)
    expect(onAdd).not.toHaveBeenCalled()
  })
})
