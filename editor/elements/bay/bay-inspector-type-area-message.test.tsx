import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  both,
  BRICK,
  CREAM,
  facetPaint,
  SAGE,
} from '../../../core/bay/bay-facet-paint-test-support'
import { HOUSE_FLOOR_ID, houseFloor, houseProject } from '../../../core/bay/bay-house-test-support'
import { sampleBowBay } from '../../../core/bay/bay-test-support'
import { facetSide } from '../../../core/commands/testing/bay-area-fixture'
import { exteriorScope } from '../../../core/commands/testing/finish-region-fixture'
import { BAY_MESSAGES, type FinishRegion, type Project } from '../../../core'
import type { EditorSession } from '../../../bridge'
import { renderElementInspector } from '../element-editor-test-support'
import { bayEditor } from './bay-editor'
import { BAY_REF, storedBay } from './bay-inspector-test-support'

afterEach(cleanup)

const ONE_AREA_LOST = '1 finish area is no longer drawn because the bay has fewer facets now.'
const TWO_AREAS_LOST = '2 finish areas are no longer drawn because the bay has fewer facets now.'
const PAINT_AND_AREA_LOST =
  'The paint of 2 facets was removed and 1 finish area is no longer drawn because the bay has ' +
  'fewer facets now.'
const ANY_AREA_MESSAGE = /finish areas? (is|are) no longer drawn/

/** An area outdoors that is one shape on the facet, so it is not drawn without that facet. */
function shapeOnFacet(facet: number): FinishRegion {
  return {
    id: `shape-${String(facet)}`,
    scope: exteriorScope(HOUSE_FLOOR_ID),
    parts: [
      {
        kind: 'outline',
        ...facetSide(facet, 'left'),
        corners: [
          { along: { from: 'start', mm: 50 }, up: { from: 'bottom', mm: 200 } },
          { along: { from: 'end', mm: 50 }, up: { from: 'bottom', mm: 200 } },
          { along: { from: 'center', mm: 0 }, up: { from: 'top', mm: 100 } },
        ],
      },
    ],
  }
}

/** The inspector of a bow window of five facets that has the areas and, at will, some paint. */
function renderBow(
  finishRegions: FinishRegion[],
  { paint, ...size }: { paint?: Project['paint']; width?: number; depth?: number } = {},
): { session: EditorSession } {
  const house = houseProject(houseFloor([sampleBowBay({ side: 'negative', ...size })]))
  return renderElementInspector(bayEditor, {
    project: { ...house, finishRegions, ...(paint && { paint }) },
    element: BAY_REF,
    activeFloorId: HOUSE_FLOOR_ID,
  })
}

async function chooseType(name: string): Promise<void> {
  await userEvent.setup().selectOptions(screen.getByLabelText('Type'), name)
}

/** What the status lines of the inspector say now; an empty line says nothing. */
function said(): (string | null)[] {
  return screen
    .getAllByRole('status')
    .map((line) => line.textContent)
    .filter((text) => text !== '')
}

describe('the Type field after a type choice that leaves finish areas undrawn', () => {
  it.each([
    { areas: [shapeOnFacet(1)], message: ONE_AREA_LOST },
    { areas: [shapeOnFacet(1), shapeOnFacet(3)], message: TWO_AREAS_LOST },
  ])('announces and is described by "$message"', async ({ areas, message }) => {
    renderBow(areas)

    await chooseType('Box bay')

    expect(screen.getByText(message)).toHaveAttribute('role', 'status')
    expect(screen.getByLabelText('Type')).toHaveAccessibleDescription(message)
  })

  it('says it in one sentence with the paint that was removed', async () => {
    const paint = facetPaint('bay-1', [undefined, both(SAGE), both(CREAM), both(BRICK)])
    renderBow([shapeOnFacet(1)], { paint })

    await chooseType('Box bay')

    expect(said()).toEqual([PAINT_AND_AREA_LOST])
    expect(screen.getByLabelText('Type')).toHaveAccessibleDescription(PAINT_AND_AREA_LOST)
  })
})

describe('the message about finish areas that are no longer drawn', () => {
  it('goes with an undo, which brings back the bow window', async () => {
    const { session } = renderBow([shapeOnFacet(1)])
    await chooseType('Box bay')
    expect(screen.getByText(ONE_AREA_LOST)).toBeInTheDocument()

    act(() => void session.undo())

    expect(storedBay(session)?.type).toBe('bow-window')
    expect(screen.queryByText(ANY_AREA_MESSAGE)).toBeNull()
  })

  it('does not appear when the type choice is refused', async () => {
    renderBow([shapeOnFacet(1)], { width: 1500, depth: 740 })

    await chooseType('Canted bay')

    expect(screen.getByRole('alert')).toHaveTextContent(BAY_MESSAGES.frontTooShort)
    expect(screen.queryByText(ANY_AREA_MESSAGE)).toBeNull()
  })
})
