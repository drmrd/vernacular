import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { solidTreatment } from '../../../core'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { distinctSwatches } from '../chimney/chimney-inspector-test-support'
import {
  partButton,
  partLabels,
  planeLabels,
  pressedParts,
} from './porch-finish-section-test-support'
import { GRADE_WITH_RISERS_MM, renderPorch, storedPorch } from './porch-inspector-test-support'

afterEach(cleanup)

const QUARTER_TURN_RADIANS = Math.PI / 2
const [CHOSEN] = distinctSwatches()
const COLUMNS_KEY = 'porch-part:porch-sample:columns'
const COLUMNS_PAINT = { [COLUMNS_KEY]: solidTreatment(CHOSEN.color, 'matte') }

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

  it('takes Columns out of the list when the supports go off, and keeps their stored finish', async () => {
    const user = userEvent.setup()
    const { session } = renderPorch(samplePorch())
    await paintTheColumns()

    await user.click(supportsBox())

    expect(partLabels()).toEqual(['Deck', 'Base', 'Steps', 'Railing', 'Trim', 'Ceiling', 'Roof'])
    expect(pressedParts()).toEqual(['Deck'])
    expect(session.getProject().paint).toEqual(COLUMNS_PAINT)
  })
})
