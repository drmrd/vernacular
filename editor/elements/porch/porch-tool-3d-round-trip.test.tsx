import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { PORCH_KIND_ID } from '../../../core'
import { mountSelectedPorch, switchToView } from './porch-steps-test-support'
import { armPorchTool } from './porch-tool-test-support'

afterEach(cleanup)

describe('a porch selected while the Porch tool is armed', () => {
  it('stays selected when the 3D-only view hides the plan and the plan comes back', async () => {
    const { selection, porch } = mountSelectedPorch()
    await armPorchTool()
    act(() => selection.setSelection([{ kind: PORCH_KIND_ID, id: porch.id }]))

    await switchToView('preview')
    await switchToView('plan')

    expect(selection.getSelectedElements().map((element) => element.id)).toEqual([porch.id])
  })
})
