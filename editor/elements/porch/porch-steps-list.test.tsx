import { describe, it, expect, afterEach, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { EditorSessionProvider } from '../../../bridge'
import { porchWithFlightOnEveryOpenSide } from '../../../core/porch/porch-samples-test-support'
import { createEditorSession } from '../../../session/testing'
import { projectWithPorches } from './porch-inspector-test-support'
import { PorchStepsList, type PorchStepsListProps } from './porch-steps-list'

afterEach(cleanup)

function renderList(canAdd: boolean) {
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
  }
  render(
    <EditorSessionProvider session={createEditorSession(projectWithPorches([props.porch]))}>
      <PorchStepsList {...props} />
    </EditorSessionProvider>,
  )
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
})
