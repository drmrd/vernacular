import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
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
import { sampleBowBay } from '../../../core/bay/bay-test-support'
import type { EditorSession } from '../../../bridge'
import { renderElementInspector } from '../element-editor-test-support'
import { bayEditor } from './bay-editor'
import { BAY_REF } from './bay-inspector-test-support'

afterEach(cleanup)

const ONE_FACET_LOST = 'The paint of 1 facet was removed because the bay has fewer facets now.'
const TWO_FACETS_LOST = 'The paint of 2 facets was removed because the bay has fewer facets now.'

const SECOND_PAINTED = [undefined, both(SAGE)]
const THREE_MIDDLE_PAINTED = [undefined, both(SAGE), both(CREAM), both(BRICK)]

/** The inspector of a painted bow window of five facets in the south wall of the sample house. */
function renderPaintedBow(facets: readonly (FacetFaces | undefined)[]): {
  session: EditorSession
} {
  const house = houseProject(houseFloor([sampleBowBay({ side: 'negative' })]))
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
