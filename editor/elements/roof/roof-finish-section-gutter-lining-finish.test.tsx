import { describe, it, expect, afterEach, vi } from 'vitest'
import { screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createSurfaceSelectionStore } from '../../../bridge'
import {
  assignSurfacePaint,
  clearSurfacePaint,
  solidTreatment,
  type ProjectCommand,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../../core'
import { gutteredHipRoof } from '../../../core/roof/roof-gutter-samples-test-support'
import { chosenSwatches, distinctSwatches } from '../chimney/chimney-inspector-test-support'
import { exactTreatments, renderSection } from './roof-finish-section-two-plane-test-support'

afterEach(cleanup)

const ROOF = gutteredHipRoof()
const LINING: SurfaceRef = { kind: 'roof-gutter', roofId: ROOF.id }
const WHOLE_ROOF: SurfaceRef = { kind: 'roof-plane', roofId: ROOF.id }
const [FIRST, SECOND] = distinctSwatches()
const FIRST_FINISH = solidTreatment(FIRST.color, 'matte')
const SECOND_FINISH = solidTreatment(SECOND.color, 'matte')
const SAME_AS_LINER = 'Same as the liner'
const SAME_AS_ROOF = 'Same as the roof'

/** The Finish section with "Gutter lining" chosen and the saved finishes given. */
function renderLining(finishes: [SurfaceRef, SurfaceTreatment][] = []) {
  const store = createSurfaceSelectionStore()
  store.select(LINING)
  const dispatch = vi.fn<(command: ProjectCommand) => void>()
  renderSection(ROOF, { store, dispatch, treatmentFor: exactTreatments(finishes) })
  return { dispatch }
}

const press = (name: string) => userEvent.setup().click(screen.getByRole('button', { name }))

describe('RoofFinishSection color of the gutter lining', () => {
  it('saves a chosen color for the lining alone', async () => {
    const { dispatch } = renderLining()

    await press(FIRST.name)

    expect(dispatch.mock.calls).toStrictEqual([[assignSurfacePaint(LINING, FIRST.color, 'matte')]])
  })

  it('shows the saved color as chosen and dispatches nothing when it is pressed again', async () => {
    const { dispatch } = renderLining([
      [LINING, FIRST_FINISH],
      [WHOLE_ROOF, SECOND_FINISH],
    ])
    expect(chosenSwatches()).toEqual([FIRST.name])

    await press(FIRST.name)

    expect(dispatch).not.toHaveBeenCalled()
  })

  it('shows no color as chosen on a lining with none, whatever the roof has', () => {
    renderLining([[WHOLE_ROOF, SECOND_FINISH]])

    expect(chosenSwatches()).toEqual([])
    expect(screen.getByRole('button', { name: SECOND.name })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('offers no roofing pattern for the lining', () => {
    renderLining()

    expect(screen.queryByRole('group', { name: 'Roofing' })).not.toBeInTheDocument()
  })
})

describe('RoofFinishSection "Same as the liner"', () => {
  it('clears the finish of the lining alone', async () => {
    const { dispatch } = renderLining([[LINING, FIRST_FINISH]])

    await press(SAME_AS_LINER)

    expect(dispatch.mock.calls).toStrictEqual([[clearSurfacePaint(LINING)]])
    expect(screen.queryByRole('button', { name: SAME_AS_ROOF })).not.toBeInTheDocument()
  })

  it('is offered only while the lining has a finish of its own', () => {
    renderLining([[LINING, FIRST_FINISH]])
    expect(screen.getByRole('button', { name: SAME_AS_LINER })).toBeInTheDocument()
    cleanup()

    renderLining([[WHOLE_ROOF, SECOND_FINISH]])

    expect(screen.queryByRole('button', { name: SAME_AS_LINER })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: SAME_AS_ROOF })).not.toBeInTheDocument()
  })

  it('is not offered while the whole roof is chosen', () => {
    const treatmentFor = exactTreatments([
      [LINING, FIRST_FINISH],
      [WHOLE_ROOF, SECOND_FINISH],
    ])
    renderSection(ROOF, { treatmentFor })

    expect(chosenSwatches()).toEqual([SECOND.name])
    expect(screen.queryByRole('button', { name: SAME_AS_LINER })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: SAME_AS_ROOF })).not.toBeInTheDocument()
  })
})
