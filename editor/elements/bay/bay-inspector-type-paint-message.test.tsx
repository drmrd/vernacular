import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  both,
  BRICK,
  CREAM,
  type FacetFaces,
  facetPaint,
  SAGE,
} from '../../../core/bay/bay-facet-paint-test-support'
import { HOUSE_FLOOR_ID, houseFloor, houseProject } from '../../../core/bay/bay-house-test-support'
import { BAY_MESSAGES } from '../../../core'
import { sampleBowBay } from '../../../core/bay/bay-test-support'
import type { EditorSession } from '../../../bridge'
import { renderElementInspector } from '../element-editor-test-support'
import { bayEditor } from './bay-editor'
import { BAY_REF, enter, storedBay } from './bay-inspector-test-support'

afterEach(cleanup)

const ONE_FACET_LOST = 'The paint of 1 facet was removed because the bay has fewer facets now.'
const TWO_FACETS_LOST = 'The paint of 2 facets was removed because the bay has fewer facets now.'

const SECOND_PAINTED = [undefined, both(SAGE)]
const THREE_MIDDLE_PAINTED = [undefined, both(SAGE), both(CREAM), both(BRICK)]
const ALL_SAGE = Array.from({ length: 5 }, () => both(SAGE))
const ANY_PAINT_MESSAGE = /^The paint of/

/** The inspector of a painted bow window of five facets in the south wall of the sample house. */
function renderPaintedBow(
  facets: readonly (FacetFaces | undefined)[],
  size: { width?: number; depth?: number } = {},
): { session: EditorSession } {
  const house = houseProject(houseFloor([sampleBowBay({ side: 'negative', ...size })]))
  return renderElementInspector(bayEditor, {
    project: { ...house, paint: facetPaint('bay-1', facets) },
    element: BAY_REF,
    activeFloorId: HOUSE_FLOOR_ID,
  })
}

async function chooseType(name: string): Promise<void> {
  await userEvent.setup().selectOptions(screen.getByLabelText('Type'), name)
}

describe('the Type field after a type choice that removes paint from facets', () => {
  it.each([
    { facets: SECOND_PAINTED, message: ONE_FACET_LOST },
    { facets: THREE_MIDDLE_PAINTED, message: TWO_FACETS_LOST },
  ])('announces and is described by "$message"', async ({ facets, message }) => {
    renderPaintedBow(facets)

    await chooseType('Box bay')

    expect(screen.getByText(message)).toHaveAttribute('role', 'status')
    expect(screen.getByLabelText('Type')).toHaveAccessibleDescription(message)
  })

  it('says so for a canted bay too, whose front keeps the paint of the middle facet', async () => {
    const { session } = renderPaintedBow(THREE_MIDDLE_PAINTED)

    await chooseType('Canted bay')

    expect(screen.getByText(TWO_FACETS_LOST)).toHaveAttribute('role', 'status')
    expect(screen.getByLabelText('Type')).toHaveAccessibleDescription(TWO_FACETS_LOST)
    expect(session.getProject().paint).toEqual(facetPaint('bay-1', [undefined, both(CREAM)]))
  })
})

describe('the message about removed paint', () => {
  it.each([
    { change: 'a new depth', make: () => enter('Depth', '500 mm') },
    { change: 'another type choice', make: () => chooseType('Bow window') },
  ])('goes at the next change of the bay: $change', async ({ make }) => {
    const { session } = renderPaintedBow(THREE_MIDDLE_PAINTED)
    await chooseType('Box bay')
    expect(screen.getByText(TWO_FACETS_LOST)).toBeInTheDocument()
    const boxBay = structuredClone(storedBay(session))

    await make()

    expect(storedBay(session)).not.toEqual(boxBay)
    expect(screen.queryByText(ANY_PAINT_MESSAGE)).toBeNull()
  })

  it('goes with an undo, which brings back the bow window and its paint', async () => {
    const { session } = renderPaintedBow(THREE_MIDDLE_PAINTED)
    const paint = structuredClone(session.getProject().paint)
    await chooseType('Box bay')
    expect(screen.getByText(TWO_FACETS_LOST)).toBeInTheDocument()

    act(() => void session.undo())

    expect(storedBay(session)?.type).toBe('bow-window')
    expect(session.getProject().paint).toEqual(paint)
    expect(screen.queryByText(ANY_PAINT_MESSAGE)).toBeNull()
  })

  it('does not appear when the new front shows all the paint of the old one', async () => {
    const { session } = renderPaintedBow(ALL_SAGE)

    await chooseType('Box bay')

    expect(storedBay(session)?.type).toBe('box-bay')
    expect(screen.queryByText(ANY_PAINT_MESSAGE)).toBeNull()
  })

  it('does not appear when the type choice is refused', async () => {
    renderPaintedBow(SECOND_PAINTED, { width: 1500, depth: 740 })

    await chooseType('Canted bay')

    expect(screen.getByRole('alert')).toHaveTextContent(BAY_MESSAGES.frontTooShort)
    expect(screen.queryByText(ANY_PAINT_MESSAGE)).toBeNull()
  })
})
