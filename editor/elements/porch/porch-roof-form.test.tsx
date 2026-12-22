import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Porch } from '../../../core'
import {
  entryBayPorch,
  insideCornerPorch,
  wrapAroundPorch,
} from '../../../core/porch/porch-inside-corner-samples-test-support'
import { porchWithoutRoof, samplePorch } from '../../../core/porch/porch-samples-test-support'
import {
  pressedRoofForms,
  renderPorchRefusingEveryChange,
  roofFormButton,
  roofFormButtonLabels,
  roofFormGroup,
  storedRoofEdges,
} from './porch-roof-controls-test-support'
import { PORCH_REF, renderPorch, storedPorch } from './porch-inspector-test-support'

afterEach(cleanup)

const ONLY_EAVE_REASON = 'A roof needs at least one eave edge'
/** The porch id that `renderPorch` selects. */
const SELECTED = { id: PORCH_REF.id }

/** The sample porch with the roof edge kind of one edge changed. */
function sampleWithGableOn(edgeId: string): Porch {
  const porch = samplePorch()
  return {
    ...porch,
    outline: porch.outline.map((edge) =>
      edge.id === edgeId ? { ...edge, roofEdge: 'gable' as const } : edge,
    ),
  }
}

describe('the roof form buttons of the porch inspector over a rectangle porch', () => {
  it('names the group "Roof form" and offers Hip, Mansard, Gable, and Shed in that order', () => {
    renderPorch(samplePorch())

    expect(roofFormButtonLabels()).toStrictEqual(['Hip', 'Mansard', 'Gable', 'Shed'])
  })

  it('presses the button of the current form and no other', () => {
    renderPorch(samplePorch())

    expect(pressedRoofForms()).toStrictEqual(['Hip'])
  })

  it('shows Mixed as text, with no button pressed, when the edges fit no form', () => {
    renderPorch(sampleWithGableOn('west'))

    expect(pressedRoofForms()).toStrictEqual([])
    expect(within(roofFormGroup()).getByText('Mixed')).toBeVisible()
  })

  it('shows no Mixed text while a form is pressed', () => {
    renderPorch(samplePorch())

    expect(within(roofFormGroup()).queryByText('Mixed')).not.toBeInTheDocument()
  })

  it('makes Gable the pressed form and the south edge a gable when Gable is pressed', async () => {
    const { session } = renderPorch(samplePorch())

    await userEvent.click(roofFormButton('Gable'))

    expect(pressedRoofForms()).toStrictEqual(['Gable'])
    expect(storedRoofEdges(session)).toStrictEqual({
      south: 'gable',
      east: undefined,
      north: undefined,
      west: undefined,
    })
  })

  it('makes the east and west edges gables when Shed is pressed', async () => {
    const { session } = renderPorch(samplePorch())

    await userEvent.click(roofFormButton('Shed'))

    expect(pressedRoofForms()).toStrictEqual(['Shed'])
    expect(storedRoofEdges(session)).toStrictEqual({
      south: undefined,
      east: 'gable',
      north: undefined,
      west: 'gable',
    })
  })

  it('puts the edges back as one undo step after a form is pressed', async () => {
    const { session } = renderPorch(samplePorch())

    await userEvent.click(roofFormButton('Gable'))
    act(() => session.undo())

    expect(storedPorch(session)).toStrictEqual(samplePorch())
    expect(session.canUndo()).toBe(false)
    expect(pressedRoofForms()).toStrictEqual(['Hip'])
  })

  it('keeps two presses in a row as two undo steps, each of which puts back one form', async () => {
    const { session } = renderPorch(samplePorch())

    await userEvent.click(roofFormButton('Gable'))
    await userEvent.click(roofFormButton('Shed'))
    act(() => session.undo())

    expect(pressedRoofForms()).toStrictEqual(['Gable'])
    expect(storedRoofEdges(session).south).toBe('gable')
    act(() => session.undo())
    expect(storedPorch(session)).toStrictEqual(samplePorch())
    expect(session.canUndo()).toBe(false)
  })

  it('goes back to Hip, and clears the stored edge kinds, when Hip is pressed after Gable', async () => {
    const { session } = renderPorch(samplePorch())

    await userEvent.click(roofFormButton('Gable'))
    await userEvent.click(roofFormButton('Hip'))

    expect(storedPorch(session)).toStrictEqual(samplePorch())
    expect(pressedRoofForms()).toStrictEqual(['Hip'])
  })

  it('reaches each button with Tab in order, and the stop keeps its place', async () => {
    renderPorch(samplePorch())
    roofFormButton('Hip').focus()

    await userEvent.tab()

    expect(roofFormButton('Mansard')).toHaveFocus()
    await userEvent.tab()
    expect(roofFormButton('Gable')).toHaveFocus()
    await userEvent.tab()
    expect(roofFormButton('Shed')).toHaveFocus()
  })

  it.each([['Enter'], [' ']])('presses the focused button with the %j key', async (key) => {
    const { session } = renderPorch(samplePorch())
    roofFormButton('Shed').focus()

    await userEvent.keyboard(key === ' ' ? ' ' : '{Enter}')

    expect(pressedRoofForms()).toStrictEqual(['Shed'])
    expect(storedRoofEdges(session).east).toBe('gable')
    expect(roofFormButton('Shed')).toHaveFocus()
  })
})

describe('the roof form buttons of the porch inspector over a porch with inside corners', () => {
  it.each([
    ['the wrap-around porch', () => wrapAroundPorch(SELECTED)],
    ['the porch with an entry bay', () => entryBayPorch(SELECTED)],
    ['the porch with an inside corner', () => insideCornerPorch(SELECTED)],
  ])('offers only Hip, pressed, and Mansard for %s', (_name, porch) => {
    renderPorch(porch())

    expect(roofFormButtonLabels()).toStrictEqual(['Hip', 'Mansard'])
    expect(pressedRoofForms()).toStrictEqual(['Hip'])
  })

  it('shows Mixed beside the Hip button once one open edge is a gable', () => {
    const porch = wrapAroundPorch(SELECTED)
    renderPorch({
      ...porch,
      outline: porch.outline.map((edge) =>
        edge.id === 'east-end' ? { ...edge, roofEdge: 'gable' as const } : edge,
      ),
    })

    expect(pressedRoofForms()).toStrictEqual([])
    expect(within(roofFormGroup()).getByText('Mixed')).toBeVisible()
  })

  it('clears the gable and presses Hip again when Hip is pressed', async () => {
    const porch = wrapAroundPorch(SELECTED)
    const { session } = renderPorch({
      ...porch,
      outline: porch.outline.map((edge) =>
        edge.id === 'east-end' ? { ...edge, roofEdge: 'gable' as const } : edge,
      ),
    })

    await userEvent.click(roofFormButton('Hip'))

    expect(storedPorch(session)).toStrictEqual(wrapAroundPorch(SELECTED))
    expect(pressedRoofForms()).toStrictEqual(['Hip'])
  })
})

describe('the roof form buttons of the porch inspector over a porch with no roof', () => {
  it('has no Roof form group', () => {
    renderPorch(porchWithoutRoof())

    expect(screen.queryByRole('group', { name: 'Roof form' })).not.toBeInTheDocument()
  })
})

describe('a roof form press that the rules refuse', () => {
  it('shows the sentence of the rule in an alert and keeps the pressed form', async () => {
    renderPorchRefusingEveryChange(samplePorch(), ONLY_EAVE_REASON)

    await userEvent.click(roofFormButton('Gable'))

    expect(screen.getByRole('alert')).toHaveTextContent(ONLY_EAVE_REASON)
    expect(pressedRoofForms()).toStrictEqual(['Hip'])
  })

  it('shows no alert before any press', () => {
    renderPorchRefusingEveryChange(samplePorch(), ONLY_EAVE_REASON)

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
