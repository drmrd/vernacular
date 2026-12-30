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
import { renderElementInspector } from '../element-editor-test-support'
import { bayEditor } from './bay-editor'
import { BAY_REF, enter, pressLock } from './bay-inspector-test-support'

afterEach(cleanup)

const PAINT = facetPaint('bay-1', [undefined, both(SAGE), both(CREAM), both(BRICK)])
const PAINT_REMOVED = 'The paint of 2 facets was removed because the bay has fewer facets now.'
const RIGHT_SIDE_SET = 'Right side set to 0.7 m to match the left side.'

/** What the status lines of the inspector say now; an empty line says nothing. */
function said(): (string | null)[] {
  return screen
    .getAllByRole('status')
    .map((line) => line.textContent)
    .filter((text) => text !== '')
}

describe('the status lines of a bay inspector, for removed paint and for the lock', () => {
  it('speak one at a time while a painted bow window becomes a box bay and gets equal sides', async () => {
    const { session } = renderElementInspector(bayEditor, {
      project: {
        ...houseProject(houseFloor([sampleBowBay({ side: 'negative' })])),
        paint: structuredClone(PAINT),
      },
      element: BAY_REF,
      activeFloorId: HOUSE_FLOOR_ID,
    })

    await userEvent.setup().selectOptions(screen.getByLabelText('Type'), 'Box bay')
    expect(said()).toEqual([PAINT_REMOVED])

    await pressLock()
    await enter('Left side', '0.7')
    expect(said()).toEqual([])

    await pressLock()
    expect(said()).toEqual([RIGHT_SIDE_SET])
    expect(screen.getByLabelText('Type')).not.toHaveAccessibleDescription()

    act(() => void session.undo())
    expect(said()).toEqual([])
  })
})
