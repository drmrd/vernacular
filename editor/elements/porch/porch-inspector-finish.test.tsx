import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { solidTreatment } from '../../../core'
import {
  porchWithFlightsOnTwoSides,
  samplePorch,
} from '../../../core/porch/porch-samples-test-support'
import { distinctSwatches } from '../chimney/chimney-inspector-test-support'
import {
  clearButton,
  flightButton,
  partButton,
  partLabels,
  planeLabels,
  pressedParts,
} from './porch-finish-section-test-support'
import { GRADE_WITH_RISERS_MM, renderPorch, storedPorch } from './porch-inspector-test-support'

afterEach(cleanup)

const QUARTER_TURN_RADIANS = Math.PI / 2
const [CHOSEN] = distinctSwatches()
const HINT = 'The part you chose is not drawn now. Choose another one.'
const COLUMNS_KEY = 'porch-part:porch-sample:columns'
const COLUMNS_PAINT = { [COLUMNS_KEY]: solidTreatment(CHOSEN.color, 'matte') }
const EAST_FLIGHT_KEY = 'porch-part:porch-sample:steps:side-steps'
const EAST_FLIGHT_PAINT = { [EAST_FLIGHT_KEY]: solidTreatment(CHOSEN.color, 'matte') }

function swatch(): HTMLElement {
  return screen.getByRole('button', { name: CHOSEN.name })
}

function supportsBox(): HTMLElement {
  const group = screen.getByRole('group', { name: 'Supports' })
  return within(group).getByRole('checkbox', { name: 'Supports' })
}

async function paintTheColumns() {
  const user = userEvent.setup()
  await user.click(partButton('Columns'))
  await user.click(swatch())
}

describe('Porch inspector Finish section', () => {
  it('ends with the Finish section, after the area line', () => {
    renderPorch(samplePorch())

    const label = screen.getByText('Finish')
    const area = screen.getByText(/^Area:/)
    expect(area.compareDocumentPosition(label)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it('stores a color for the columns under their own paint entry and takes it back in one undo step', async () => {
    const { session } = renderPorch(samplePorch())

    await paintTheColumns()

    expect(session.getProject().paint).toEqual(COLUMNS_PAINT)
    expect(swatch()).toHaveAttribute('aria-pressed', 'true')
    act(() => session.undo())
    expect(session.getProject().paint?.[COLUMNS_KEY]).toBeUndefined()
    expect(swatch()).toHaveAttribute('aria-pressed', 'false')
    expect(storedPorch(session)).toStrictEqual(samplePorch())
    expect(session.canUndo()).toBe(false)
  })

  it('names the planes of the porch roof by the north bearing of the site', async () => {
    const user = userEvent.setup()
    renderPorch(samplePorch(), {
      gradeElevation: GRADE_WITH_RISERS_MM,
      northBearing: QUARTER_TURN_RADIANS,
    })

    await user.click(partButton('Roof'))

    expect(planeLabels()).toEqual(['Whole roof', 'West plane', 'South plane', 'North plane'])
  })

  it('chooses no other part when the supports go off, and Columns again after one undo', async () => {
    const user = userEvent.setup()
    const { session } = renderPorch(samplePorch())
    await paintTheColumns()

    await user.click(supportsBox())

    expect(partLabels()).toEqual(['Deck', 'Base', 'Steps', 'Railing', 'Trim', 'Ceiling', 'Roof'])
    expect(pressedParts()).toEqual([])
    expect(screen.getAllByRole('status').map((status) => status.textContent)).toContain(HINT)
    expect(screen.queryByRole('button', { name: CHOSEN.name })).not.toBeInTheDocument()
    expect(session.getProject().paint).toEqual(COLUMNS_PAINT)
    act(() => session.undo())
    expect(pressedParts()).toEqual(['Columns'])
    expect(swatch()).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('Porch inspector finish of one flight', () => {
  async function paintTheEastSteps() {
    const user = userEvent.setup()
    await user.click(partButton('Steps'))
    await user.click(flightButton('East steps'))
    await user.click(swatch())
  }

  it('stores a color under the paint entry of that flight and takes it back in one undo step', async () => {
    const { session } = renderPorch(porchWithFlightsOnTwoSides())

    await paintTheEastSteps()

    expect(session.getProject().paint).toEqual(EAST_FLIGHT_PAINT)
    act(() => session.undo())
    expect(session.getProject().paint?.[EAST_FLIGHT_KEY]).toBeUndefined()
    expect(session.canUndo()).toBe(false)
  })

  it('removes the stored finish with "Same as the steps", and one undo brings it back', async () => {
    const user = userEvent.setup()
    const { session } = renderPorch(porchWithFlightsOnTwoSides())
    await paintTheEastSteps()

    await user.click(screen.getByRole('button', { name: 'Same as the steps' }))

    expect(session.getProject().paint?.[EAST_FLIGHT_KEY]).toBeUndefined()
    expect(clearButton()).not.toBeInTheDocument()
    act(() => session.undo())
    expect(session.getProject().paint).toEqual(EAST_FLIGHT_PAINT)
  })
})
