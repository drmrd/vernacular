import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Porch } from '../../../core'
import {
  entryBayPorch,
  teePorch,
  wrapAroundPorch,
} from '../../../core/porch/porch-inside-corner-samples-test-support'
import { bodySidesOf } from '../../../core/porch/porch-roof-body-sides-test-support'
import { teeBodies } from '../../../core/porch/porch-tee-bodies-test-support'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { PORCH_REF, renderPorch, storedPorch } from './porch-inspector-test-support'
import {
  expectRoofSideRows,
  pressedRoofForms,
  pressedRoofSideKinds,
  renderPorchRefusingEveryChange,
  roofFormButton,
  roofFormGroup,
  roofSideButton,
  roofSideButtonLabels,
  storedRoofEdges,
} from './porch-roof-controls-test-support'

afterEach(cleanup)

const ONLY_EAVE_REASON = 'A roof needs at least one eave edge'
const HALF_TURN_RADIANS = Math.PI
const TEE_EAST_END_MM = 7000
/** The porch id that `renderPorch` selects. */
const SELECTED = { id: PORCH_REF.id }

function withRoofEdges(porch: Porch, kinds: Record<string, 'gable' | 'abutting'>): Porch {
  return {
    ...porch,
    outline: porch.outline.map((edge) => {
      const kind = kinds[edge.id]
      return kind === undefined ? edge : { ...edge, roofEdge: kind }
    }),
  }
}

describe('the roof side rows of the porch inspector over a rectangle porch', () => {
  it('lists a row for each open edge, in outline order, and none for the attached edge', () => {
    renderPorch(samplePorch())

    expectRoofSideRows(['South edge', 'East edge', 'West edge'])
  })

  it('gives each row the buttons Eave, Gable, and Against a wall in that order', () => {
    renderPorch(samplePorch())

    for (const row of ['South edge', 'East edge', 'West edge']) {
      expect(roofSideButtonLabels(row)).toStrictEqual(['Eave', 'Gable', 'Against a wall'])
    }
  })

  it('presses the kind each edge has, which is Eave for an edge with none stored', () => {
    renderPorch(withRoofEdges(samplePorch(), { east: 'abutting', west: 'gable' }))

    expect(pressedRoofSideKinds('South edge')).toStrictEqual(['Eave'])
    expect(pressedRoofSideKinds('East edge')).toStrictEqual(['Against a wall'])
    expect(pressedRoofSideKinds('West edge')).toStrictEqual(['Gable'])
  })

  it('names the rows by the compass side the edges face, turned by the north bearing', () => {
    renderPorch(samplePorch(), { northBearing: HALF_TURN_RADIANS })

    expectRoofSideRows(['North edge', 'West edge', 'East edge'])
  })

  it('stores a gable on the south edge, presses it, and presses the Gable form', async () => {
    const { session } = renderPorch(samplePorch())

    await userEvent.click(roofSideButton('South edge', 'Gable'))

    expect(pressedRoofSideKinds('South edge')).toStrictEqual(['Gable'])
    expect(pressedRoofSideKinds('East edge')).toStrictEqual(['Eave'])
    expect(storedRoofEdges(session)).toStrictEqual({
      south: 'gable',
      east: undefined,
      north: undefined,
      west: undefined,
    })
    expect(pressedRoofForms()).toStrictEqual(['Gable'])
  })

  it('reads the form as Mixed after a gable on only the west edge', async () => {
    renderPorch(samplePorch())

    await userEvent.click(roofSideButton('West edge', 'Gable'))

    expect(pressedRoofForms()).toStrictEqual([])
    expect(within(roofFormGroup()).getByText('Mixed')).toBeVisible()
  })

  it('stores Against a wall on the east edge', async () => {
    const { session } = renderPorch(samplePorch())

    await userEvent.click(roofSideButton('East edge', 'Against a wall'))

    expect(storedRoofEdges(session).east).toBe('abutting')
    expect(pressedRoofSideKinds('East edge')).toStrictEqual(['Against a wall'])
  })

  it('stores no kind again when Eave is pressed after Gable', async () => {
    const { session } = renderPorch(samplePorch())

    await userEvent.click(roofSideButton('South edge', 'Gable'))
    await userEvent.click(roofSideButton('South edge', 'Eave'))

    expect(storedPorch(session)).toStrictEqual(samplePorch())
  })

  it('puts the edge back as one undo step after a press', async () => {
    const { session } = renderPorch(samplePorch())

    await userEvent.click(roofSideButton('South edge', 'Gable'))
    act(() => session.undo())

    expect(storedPorch(session)).toStrictEqual(samplePorch())
    expect(session.canUndo()).toBe(false)
    expect(pressedRoofSideKinds('South edge')).toStrictEqual(['Eave'])
  })
})

describe('two presses in a row in the roof side rows', () => {
  it('are two undo steps when they are on one row', async () => {
    const { session } = renderPorch(samplePorch())

    await userEvent.click(roofSideButton('South edge', 'Gable'))
    await userEvent.click(roofSideButton('South edge', 'Against a wall'))
    act(() => session.undo())

    expect(pressedRoofSideKinds('South edge')).toStrictEqual(['Gable'])
    act(() => session.undo())
    expect(storedPorch(session)).toStrictEqual(samplePorch())
    expect(session.canUndo()).toBe(false)
  })

  it('are two undo steps when they are on two rows', async () => {
    const { session } = renderPorch(samplePorch())

    await userEvent.click(roofSideButton('East edge', 'Against a wall'))
    await userEvent.click(roofSideButton('West edge', 'Gable'))
    act(() => session.undo())

    expect(storedRoofEdges(session).east).toBe('abutting')
    expect(storedRoofEdges(session).west).toBeUndefined()
    act(() => session.undo())
    expect(storedPorch(session)).toStrictEqual(samplePorch())
    expect(session.canUndo()).toBe(false)
  })

  it('are two undo steps when a form press comes first', async () => {
    const { session } = renderPorch(samplePorch())

    await userEvent.click(roofFormButton('Shed'))
    await userEvent.click(roofSideButton('East edge', 'Eave'))
    act(() => session.undo())

    expect(pressedRoofForms()).toStrictEqual(['Shed'])
    expect(storedRoofEdges(session).east).toBe('gable')
    act(() => session.undo())
    expect(storedPorch(session)).toStrictEqual(samplePorch())
    expect(session.canUndo()).toBe(false)
  })
})

describe('the roof side buttons by keyboard', () => {
  it('reaches Gable and then Against a wall from Eave with Tab', async () => {
    renderPorch(samplePorch())
    roofSideButton('East edge', 'Eave').focus()

    await userEvent.tab()
    expect(roofSideButton('East edge', 'Gable')).toHaveFocus()
    await userEvent.tab()
    expect(roofSideButton('East edge', 'Against a wall')).toHaveFocus()
  })

  it.each([['{Enter}'], [' ']])('presses the focused button with the %j key', async (key) => {
    const { session } = renderPorch(samplePorch())
    roofSideButton('East edge', 'Gable').focus()

    await userEvent.keyboard(key)

    expect(pressedRoofSideKinds('East edge')).toStrictEqual(['Gable'])
    expect(storedRoofEdges(session).east).toBe('gable')
    expect(roofSideButton('East edge', 'Gable')).toHaveFocus()
  })
})

describe('a roof side press that the rules refuse', () => {
  const eastAndWestGabled = () => withRoofEdges(samplePorch(), { east: 'gable', west: 'gable' })

  it('shows the sentence of the rule in an alert, and the row keeps its old kind', async () => {
    const { session } = renderPorch(eastAndWestGabled())

    await userEvent.click(roofSideButton('South edge', 'Gable'))

    expect(screen.getByRole('alert')).toHaveTextContent(ONLY_EAVE_REASON)
    expect(pressedRoofSideKinds('South edge')).toStrictEqual(['Eave'])
    expect(storedPorch(session)).toStrictEqual(eastAndWestGabled())
    expect(session.canUndo()).toBe(false)
  })

  it('takes the alert away once a later press is accepted', async () => {
    renderPorch(eastAndWestGabled())
    await userEvent.click(roofSideButton('South edge', 'Gable'))

    await userEvent.click(roofSideButton('East edge', 'Eave'))

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(pressedRoofSideKinds('East edge')).toStrictEqual(['Eave'])
  })

  it('shows the sentence in an alert when the rules refuse the press of any row', async () => {
    renderPorchRefusingEveryChange(samplePorch(), ONLY_EAVE_REASON)

    await userEvent.click(roofSideButton('West edge', 'Against a wall'))

    expect(screen.getByRole('alert')).toHaveTextContent(ONLY_EAVE_REASON)
    expect(pressedRoofSideKinds('West edge')).toStrictEqual(['Eave'])
  })
})

describe('the roof side rows of the porch inspector over a porch with inside corners', () => {
  it.each([
    ['the wrap-around porch', () => wrapAroundPorch(SELECTED), 4],
    ['the porch with an entry bay', () => entryBayPorch(SELECTED), 6],
    ['the T porch', () => teePorch(TEE_EAST_END_MM, SELECTED), 6],
  ])('lists a row for each roof side of %s', (_name, porch, rowCount) => {
    renderPorch(porch())

    expect(screen.getAllByRole('group', { name: / edge( \d+)?$/ })).toHaveLength(rowCount)
  })

  it('lists the rows of the wrap-around porch in the order of its roof sides', () => {
    renderPorch(wrapAroundPorch(SELECTED))

    expectRoofSideRows(['South edge', 'East edge', 'North edge', 'West edge'])
  })

  it('numbers the rows of the entry bay porch that face one way, in outline order', () => {
    renderPorch(entryBayPorch(SELECTED))

    expectRoofSideRows([
      'South edge 1',
      'West edge 1',
      'South edge 2',
      'East edge 1',
      'East edge 2',
      'West edge 2',
    ])
  })

  it('lists the rows of the T porch in the order of its roof sides', () => {
    renderPorch(teePorch(TEE_EAST_END_MM, SELECTED))

    expectRoofSideRows([
      'South edge',
      'East edge 1',
      'North edge 1',
      'East edge 2',
      'North edge 2',
      'West edge',
    ])
  })

  it('sets the kind on both edges of the front side with one press and one undo step', async () => {
    const { session } = renderPorch(entryBayPorch(SELECTED))

    await userEvent.click(roofSideButton('South edge 1', 'Gable'))

    expect(storedRoofEdges(session)).toStrictEqual(
      Object.fromEntries(
        entryBayPorch(SELECTED).outline.map((edge) => [
          edge.id,
          edge.id === 'front-west' || edge.id === 'front-east' ? 'gable' : undefined,
        ]),
      ),
    )
    expect(pressedRoofSideKinds('South edge 1')).toStrictEqual(['Gable'])
    act(() => session.undo())
    expect(storedPorch(session)).toStrictEqual(entryBayPorch(SELECTED))
    expect(session.canUndo()).toBe(false)
  })

  it('changes the roof body behind the house corner when the open back of the T is a gable', async () => {
    const { session } = renderPorch(teePorch(TEE_EAST_END_MM, SELECTED))

    await userEvent.click(roofSideButton('North edge 1', 'Gable'))

    const stored = storedPorch(session)
    expect(storedRoofEdges(session)['rear-open']).toBe('gable')
    expect(stored && bodySidesOf(stored)).toEqual(teeBodies(TEE_EAST_END_MM, 'gable'))
  })

  it('stores Against a wall on the north edge of the wrap-around porch', async () => {
    const { session } = renderPorch(wrapAroundPorch(SELECTED))

    await userEvent.click(roofSideButton('North edge', 'Against a wall'))

    expect(storedRoofEdges(session)['north-end']).toBe('abutting')
    expect(pressedRoofForms()).toStrictEqual([])
  })
})
