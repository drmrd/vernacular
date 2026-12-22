import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BOW_WINDOW, sampleBowBay } from '../../../core/bay/bay-test-support'
import type { Bay } from '../../../core'
import {
  enter,
  renderBayInspector,
  resetBayMeasureFace,
  storedBay,
} from './bay-inspector-test-support'

afterEach(() => {
  cleanup()
  resetBayMeasureFace()
})

const CASEMENT = { ...BOW_WINDOW }
const DOUBLE_HUNG = { ...BOW_WINDOW, type: 'double-hung-window' }
const NARROW_MM = 200

function bowOf(windows: readonly (typeof CASEMENT)[]): Bay {
  return sampleBowBay({ facets: windows.map((window) => ({ window })) })
}

async function showFacet(name: string): Promise<void> {
  await userEvent.setup().selectOptions(screen.getByLabelText('Facet'), name)
}

// The sample bow is 2400 wide and 450 deep, so each facet is 522 mm long at its centerline. The
// face of the first facet starts 22 mm inside the centerline end at the host wall, and the face of
// the third facet starts 11 mm before its centerline end. A post beside a double-hung facet is
// 100 mm and any other post is 50 mm, and each facet gives half of a shared post, but a whole jamb
// of its own sash at the host wall. With the first facet double-hung, the first three facets below
// have posts of 100 and 50 mm, 50 and 25 mm, and 25 and 25 mm.
const BESIDE_DOUBLE_HUNG = bowOf([DOUBLE_HUNG, CASEMENT, CASEMENT, CASEMENT, CASEMENT])

describe('the window position of a facet of a bow with posts of different widths', () => {
  it.each([
    { facet: 'Facet 1', position: '0.078' },
    { facet: 'Facet 2', position: '0.061' },
    { facet: 'Facet 3', position: '0.036' },
  ])(
    'reads $position from the left end of the outer face of $facet for a window that fills it',
    async ({ facet, position }) => {
      renderBayInspector(BESIDE_DOUBLE_HUNG)

      await showFacet(facet)

      expect(screen.getByLabelText('Window position')).toHaveValue(position)
    },
  )

  // A window of its own width stands in the middle of the clear span between the two posts, which
  // is 372 mm long on the first and the third facet. The middle of the facet is not that point
  // where the two posts differ.
  it.each([
    { facet: 'Facet 1', position: '0.164' },
    { facet: 'Facet 2', position: '0.184' },
  ])(
    'reads $position from the left end of the outer face of $facet for a centered window 200 mm wide',
    async ({ facet, position }) => {
      const windows = [DOUBLE_HUNG, CASEMENT, CASEMENT, CASEMENT, CASEMENT].map((window) => ({
        ...window,
        width: NARROW_MM,
      }))
      renderBayInspector(bowOf(windows))

      await showFacet(facet)

      expect(screen.getByLabelText('Window position')).toHaveValue(position)
    },
  )

  it('stores no offset for a position typed where a window stands in the middle of the clear span', async () => {
    const windows = [DOUBLE_HUNG, CASEMENT, CASEMENT, CASEMENT, CASEMENT].map((window) => ({
      ...window,
      width: NARROW_MM,
    }))
    const { session } = renderBayInspector(bowOf(windows))

    await enter('Window position', '163.867 mm')

    expect(storedBay(session)?.facets?.[0]?.window?.offset).toBeCloseTo(0, 1)
  })
})
