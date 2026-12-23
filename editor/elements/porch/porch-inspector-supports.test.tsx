import { describe, it, expect, afterEach } from 'vitest'
import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DEFAULT_PORCH_SUPPORTS, porchParametersOf, type PorchSupports } from '../../../core'
import { porchWithoutSupports, samplePorch } from '../../../core/porch/porch-samples-test-support'
import { enterLength, metersText, renderPorch, storedPorch } from './porch-inspector-test-support'

afterEach(cleanup)

const PIER_AND_BEAM_SENTENCE = 'Porch pier top is at or above the bottom of the porch beam'
const NEW_COLUMN_WIDTH_MM = 200
const NEW_MAXIMUM_SPACING_MM = 3000
const NEW_PIER_HEIGHT_MM = 300
const SECOND_PIER_HEIGHT_MM = 500
const NEW_PIER_WIDTH_MM = 400
const TOO_TALL_PIER_HEIGHT_MM = 3000

function sampleSupports(): PorchSupports {
  const { supports } = samplePorch()
  if (!supports) throw new Error('The sample porch has no supports')
  return supports
}

function supportsGroup() {
  return screen.getByRole('group', { name: 'Supports' })
}

function supportsBox() {
  return within(supportsGroup()).getByRole('checkbox', { name: 'Supports' })
}

function shapeButton(name: 'Round' | 'Square') {
  return within(within(supportsGroup()).getByRole('group', { name: 'Shape' })).getByRole('button', {
    name,
  })
}

describe('Porch inspector supports', () => {
  it('shows a "Supports" group with its box checked and five controls for a porch with supports', () => {
    renderPorch(samplePorch())

    const group = supportsGroup()
    expect(within(group).getByRole('checkbox', { name: 'Supports' })).toBeChecked()
    expect(shapeButton('Round')).toBeInTheDocument()
    expect(shapeButton('Square')).toBeInTheDocument()
    expect(within(group).getByLabelText('Column width')).toHaveValue(
      metersText(sampleSupports().columnWidth),
    )
    expect(within(group).getByLabelText('Largest spacing')).toHaveValue(
      metersText(sampleSupports().maximumSpacing),
    )
    expect(within(group).getByLabelText('Pier height')).toHaveValue(
      metersText(sampleSupports().pierHeight),
    )
    expect(within(group).getByLabelText('Pier width')).toHaveValue(
      metersText(sampleSupports().pierWidth),
    )
  })

  it('shows the box clear and no supports field for a porch with none', () => {
    renderPorch(porchWithoutSupports())

    const group = supportsGroup()
    expect(within(group).getByRole('checkbox', { name: 'Supports' })).not.toBeChecked()
    expect(within(group).queryByRole('group', { name: 'Shape' })).not.toBeInTheDocument()
    expect(within(group).queryByLabelText('Column width')).not.toBeInTheDocument()
    expect(within(group).queryByLabelText('Largest spacing')).not.toBeInTheDocument()
    expect(within(group).queryByLabelText('Pier height')).not.toBeInTheDocument()
    expect(within(group).queryByLabelText('Pier width')).not.toBeInTheDocument()
  })

  it('turns the supports on with the starting values, in one undo step', async () => {
    const user = userEvent.setup()
    const { session } = renderPorch(porchWithoutSupports())

    await user.click(supportsBox())

    expect(storedPorch(session)?.supports).toStrictEqual(DEFAULT_PORCH_SUPPORTS)
    expect(supportsBox()).toBeChecked()
    act(() => session.undo())
    const afterUndo = storedPorch(session)
    expect(afterUndo).toBeDefined()
    expect(afterUndo && 'supports' in afterUndo).toBe(false)
    expect(session.canUndo()).toBe(false)
  })

  it('turns the supports off, and undo brings back the values they had', async () => {
    const user = userEvent.setup()
    const { session } = renderPorch(samplePorch())

    await user.click(supportsBox())

    const stored = storedPorch(session)
    expect(stored).toBeDefined()
    expect(stored && 'supports' in stored).toBe(false)
    expect(supportsBox()).not.toBeChecked()
    act(() => session.undo())
    expect(storedPorch(session)?.supports).toStrictEqual(sampleSupports())
    expect(session.canUndo()).toBe(false)
  })

  it('presses the stored shape, and stores the other shape when it is pressed', async () => {
    const user = userEvent.setup()
    const { session } = renderPorch(samplePorch())
    expect(shapeButton('Square')).toHaveAttribute('aria-pressed', 'true')
    expect(shapeButton('Round')).toHaveAttribute('aria-pressed', 'false')

    await user.click(shapeButton('Round'))

    expect(storedPorch(session)?.supports).toStrictEqual({ ...sampleSupports(), shape: 'round' })
    expect(shapeButton('Round')).toHaveAttribute('aria-pressed', 'true')
    expect(shapeButton('Square')).toHaveAttribute('aria-pressed', 'false')
  })

  it('dispatches nothing when the pressed shape is chosen again', async () => {
    const user = userEvent.setup()
    const { session } = renderPorch(samplePorch())

    await user.click(shapeButton('Square'))

    expect(session.canUndo()).toBe(false)
    expect(storedPorch(session)?.supports).toStrictEqual(sampleSupports())
  })
})

describe('Porch inspector supports fields', () => {
  it.each<[string, keyof PorchSupports, number]>([
    ['Column width', 'columnWidth', NEW_COLUMN_WIDTH_MM],
    ['Largest spacing', 'maximumSpacing', NEW_MAXIMUM_SPACING_MM],
    ['Pier height', 'pierHeight', NEW_PIER_HEIGHT_MM],
    ['Pier width', 'pierWidth', NEW_PIER_WIDTH_MM],
  ])('dispatches the stored parameters with the %s only changed', async (label, key, value) => {
    const { session } = renderPorch(samplePorch())

    await enterLength(label, value)

    const stored = storedPorch(session)
    expect(stored && porchParametersOf(stored)).toStrictEqual(
      porchParametersOf({ ...samplePorch(), supports: { ...sampleSupports(), [key]: value } }),
    )
  })

  it('undoes two pier height commits in a row in two steps, the first giving back the first commit', async () => {
    const { session } = renderPorch(samplePorch())

    await enterLength('Pier height', NEW_PIER_HEIGHT_MM)
    await enterLength('Pier height', SECOND_PIER_HEIGHT_MM)
    expect(storedPorch(session)?.supports?.pierHeight).toBe(SECOND_PIER_HEIGHT_MM)
    act(() => session.undo())
    expect(storedPorch(session)?.supports?.pierHeight).toBe(NEW_PIER_HEIGHT_MM)
    act(() => session.undo())

    expect(storedPorch(session)?.supports?.pierHeight).toBe(sampleSupports().pierHeight)
    expect(session.canUndo()).toBe(false)
  })

  it('marks "Pier height" invalid, shows "Porch pier top is at or above the bottom of the porch beam", and leaves the porch as it was', async () => {
    const { session } = renderPorch(samplePorch())

    await enterLength('Pier height', TOO_TALL_PIER_HEIGHT_MM)

    expect(screen.getByText(PIER_AND_BEAM_SENTENCE)).toBeInTheDocument()
    expect(screen.getByLabelText('Pier height')).toHaveAttribute('aria-invalid', 'true')
    expect(storedPorch(session)?.supports).toStrictEqual(sampleSupports())
    expect(session.canUndo()).toBe(false)
  })
})
