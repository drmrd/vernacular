import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen, within } from '@testing-library/react'
import type { PeriodId, Porch, RoofGutter } from '../../../core'
import {
  PORCH_GUTTER,
  withPorchGutters,
  withStoredValues,
} from '../../../core/porch/porch-gutter-samples-test-support'
import { entryBayPorch } from '../../../core/porch/porch-inside-corner-samples-test-support'
import { porchWithoutRoof, samplePorch } from '../../../core/porch/porch-samples-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { porchEditor } from './porch-editor'
import {
  allEavesBox,
  gutterGroup,
  onEveryOpenSide,
  pressAllEaves,
  roofGroup,
  storedGutters,
} from './porch-gutter-inspector-test-support'
import {
  PORCH_FLOOR_ID,
  PORCH_REF,
  projectWithPorches,
  renderPorch,
} from './porch-inspector-test-support'

afterEach(cleanup)

const HINT =
  'A box gutter is a lined trough set into the top of the roof along an eave. It does not show from the ground.'
const VICTORIAN: RoofGutter = { kind: 'box', width: 200, depth: 125, liner: 'terne' }
const OWN_GUTTER: RoofGutter = { kind: 'box', width: 175, depth: 90, liner: 'copper' }
const ENTRY_BAY_OPEN_EDGES = [
  'front-west',
  'bay-west',
  'bay-front',
  'bay-east',
  'front-east',
  'east-end',
  'west-end',
]

/** Renders the porch on a floor with its own period, in a project of another period. */
function renderPorchOfPeriod(porch: Porch, period: PeriodId) {
  const project = projectWithPorches([porch])
  project.floors = project.floors.map((floor) => ({ ...floor, periodOverride: period }))
  return renderElementInspector(porchEditor, {
    project,
    element: PORCH_REF,
    activeFloorId: PORCH_FLOOR_ID,
  })
}

describe('Porch inspector "Gutters" group', () => {
  it('sits in the Roof group after Overhang and says what a box gutter is', () => {
    renderPorch(samplePorch())

    expect(gutterGroup()).toHaveAccessibleDescription(HINT)
    const overhang = within(roofGroup()).getByLabelText('Overhang')
    expect(overhang.compareDocumentPosition(gutterGroup())).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it('is not there while the porch has no roof', () => {
    renderPorch(withPorchGutters(porchWithoutRoof(), { south: PORCH_GUTTER }))

    expect(screen.queryByRole('group', { name: 'Gutters' })).not.toBeInTheDocument()
  })

  it('is not there while the porch has a roof with no open eave', () => {
    const attachedEave = withStoredValues(samplePorch(), ['north'], { roofEdge: 'eave' })

    renderPorch(withStoredValues(attachedEave, ['south', 'east', 'west'], { roofEdge: 'abutting' }))

    expect(roofGroup()).toBeVisible()
    expect(screen.queryByRole('group', { name: 'Gutters' })).not.toBeInTheDocument()
  })

  it('leaves the box for all eaves unchecked while no eave has a gutter', () => {
    renderPorch(samplePorch())

    expect(allEavesBox()).not.toBeChecked()
    expect(allEavesBox()).not.toBePartiallyChecked()
  })

  it('checks the box for all eaves when every eave side has a gutter', () => {
    renderPorch(withPorchGutters(samplePorch(), onEveryOpenSide(OWN_GUTTER)))

    expect(allEavesBox()).toBeChecked()
    expect(allEavesBox()).not.toBePartiallyChecked()
  })

  it('partly checks the box for all eaves when only some eaves have a gutter', () => {
    renderPorch(withPorchGutters(samplePorch(), { east: OWN_GUTTER }))

    expect(allEavesBox()).toBePartiallyChecked()
  })
})

describe('Porch inspector "Box gutters on all eaves"', () => {
  it.each([
    {
      label: 'each open side, and the attached side none',
      porch: samplePorch(),
      expected: onEveryOpenSide(VICTORIAN),
    },
    {
      label: 'only the eave side when the other open sides are gables',
      porch: withStoredValues(samplePorch(), ['east', 'west'], { roofEdge: 'gable' }),
      expected: { south: VICTORIAN },
    },
  ])(
    'gives the gutter of the period of the floor to $label, in one undo step',
    async ({ porch, expected }) => {
      const { session } = renderPorchOfPeriod(porch, 'victorian')

      await pressAllEaves()

      expect(storedGutters(session)).toStrictEqual(expected)
      act(() => session.undo())
      expect(storedGutters(session)).toStrictEqual({})
      expect(session.canUndo()).toBe(false)
    },
  )

  it('copies the one gutter of the porch to the sides that have none', async () => {
    const porch = withPorchGutters(samplePorch(), { east: OWN_GUTTER })
    const { session } = renderPorchOfPeriod(porch, 'victorian')

    await pressAllEaves()

    expect(storedGutters(session)).toStrictEqual(onEveryOpenSide(OWN_GUTTER))
  })

  it('takes every gutter off in one undo step when each eave side has one', async () => {
    const gutters = { south: PORCH_GUTTER, east: OWN_GUTTER, west: PORCH_GUTTER }
    const { session } = renderPorch(withPorchGutters(samplePorch(), gutters))

    await pressAllEaves()

    expect(storedGutters(session)).toStrictEqual({})
    act(() => session.undo())
    expect(storedGutters(session)).toStrictEqual(gutters)
    expect(session.canUndo()).toBe(false)
  })

  it('stores the gutter on both edges of a side that two edges share', async () => {
    const { session } = renderPorchOfPeriod(entryBayPorch({ id: PORCH_REF.id }), 'victorian')

    await pressAllEaves()

    expect(storedGutters(session)).toStrictEqual(
      Object.fromEntries(ENTRY_BAY_OPEN_EDGES.map((id) => [id, VICTORIAN])),
    )
  })
})
