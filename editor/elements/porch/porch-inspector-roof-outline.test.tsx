import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setPorchOutline } from '../../../core'
import { wrapAroundPorch } from '../../../core/porch/porch-inside-corner-samples-test-support'
import { porchWithoutRoof, samplePorch } from '../../../core/porch/porch-samples-test-support'
import { formatPitch } from '../pitch-entry'
import { PORCH_FLOOR_ID, renderPorch, storedPorch } from './porch-inspector-test-support'

afterEach(cleanup)

const WRAP_AROUND_PITCH = 0.25
const WRAP_AROUND_OVERHANG_MM = '0.3'
/** The porch id that `renderPorch` selects. */
const SELECTED_ID = { id: 'porch-sample' }
const ONLY_EAVE_REASON = 'A roof needs at least one eave edge'

function roofGroup() {
  return screen.getByRole('group', { name: 'Roof' })
}

describe('the roof group of the porch inspector over a porch with inside corners', () => {
  it('shows the pitch and the overhang of the roof', () => {
    renderPorch(wrapAroundPorch(SELECTED_ID))

    expect(within(roofGroup()).getByLabelText('Overhang')).toHaveValue(WRAP_AROUND_OVERHANG_MM)
    expect(within(roofGroup()).getByLabelText('Pitch')).toHaveValue(
      formatPitch(WRAP_AROUND_PITCH, 'metric'),
    )
  })

  it('takes the roof off in one undo step, and undo puts it back', async () => {
    const { session } = renderPorch(wrapAroundPorch(SELECTED_ID))

    await userEvent.click(within(roofGroup()).getByRole('checkbox', { name: 'Roof' }))

    expect(storedPorch(session)?.roof).toBeUndefined()
    act(() => session.undo())
    expect(storedPorch(session)?.roof).toStrictEqual(wrapAroundPorch(SELECTED_ID).roof)
    expect(session.canUndo()).toBe(false)
  })
})

describe('the roof edge kinds of a porch that the command for its outline sets', () => {
  it('sets a gable on one open edge and takes it back in one undo step', () => {
    const { session } = renderPorch(samplePorch())
    const outline = samplePorch().outline.map((edge) =>
      edge.id === 'south' ? { ...edge, roofEdge: 'gable' as const } : edge,
    )

    act(() => session.dispatch(setPorchOutline(PORCH_FLOOR_ID, 'porch-sample', outline)))

    expect(storedPorch(session)?.outline.map((edge) => edge.roofEdge)).toStrictEqual([
      'gable',
      undefined,
      undefined,
      undefined,
    ])
    act(() => session.undo())
    expect(storedPorch(session)).toStrictEqual(samplePorch())
    expect(session.canUndo()).toBe(false)
  })

  it('refuses a roof with no eave, with the rule sentence, and leaves the porch as it was', () => {
    const { session } = renderPorch(samplePorch())
    const outline = samplePorch().outline.map((edge) =>
      edge.kind === 'open' ? { ...edge, roofEdge: 'gable' as const } : edge,
    )

    expect(() =>
      session.dispatch(setPorchOutline(PORCH_FLOOR_ID, 'porch-sample', outline)),
    ).toThrow(
      expect.objectContaining({ cause: expect.objectContaining({ message: ONLY_EAVE_REASON }) }),
    )

    expect(storedPorch(session)).toStrictEqual(samplePorch())
    expect(session.canUndo()).toBe(false)
  })
})

describe('the roof form and the roof edge controls of the porch inspector', () => {
  it('are not there for a porch with no roof', () => {
    renderPorch(porchWithoutRoof())

    expect(screen.queryByRole('group', { name: 'Roof form' })).not.toBeInTheDocument()
    expect(screen.queryAllByRole('group', { name: / edge( \d+)?$/ })).toHaveLength(0)
  })
})
