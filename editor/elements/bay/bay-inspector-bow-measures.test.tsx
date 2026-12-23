import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { sampleBowBay } from '../../../core/bay/bay-test-support'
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

const BOW = sampleBowBay({ side: 'negative' })
/** Each typed value is within this many millimeters of the stored size that makes it show. */
const TOLERANCE_MM = 0.01
const BOW_TOO_DEEP = 'A bow window must be no deeper than half its width'

async function chooseFace(face: 'Outer face' | 'Inner face'): Promise<void> {
  await userEvent.setup().click(screen.getByRole('button', { name: face }))
}

// The sample bow is 2400 wide and 450 deep at the centerlines, with five facets and walls 150 mm
// thick all round. The metric fields read meters.
describe('the measures of the inspector of a bow', () => {
  it.each([
    { face: 'Outer face', depth: '0.431', width: '2.444', facetLength: '0.544' },
    { face: 'Inner face', depth: '0.431', width: '2.356', facetLength: '0.5' },
  ] as const)(
    'shows the depth, the width, and the facet length of the sample bow at the $face',
    async ({ face, ...shown }) => {
      renderBayInspector(BOW)

      await chooseFace(face)

      expect(screen.getByLabelText('Depth')).toHaveValue(shown.depth)
      expect(screen.getByLabelText('Width')).toHaveValue(shown.width)
      expect(screen.getByLabelText('Facet length')).toHaveValue(shown.facetLength)
    },
  )

  it.each([
    { face: 'Outer face', label: 'Depth', entry: '500 mm', width: 2393.042, depth: 522.051 },
    { face: 'Outer face', label: 'Width', entry: '2500 mm', width: 2456.719, depth: 449.966 },
    { face: 'Inner face', label: 'Depth', entry: '500 mm', width: 2406.678, depth: 522.039 },
    { face: 'Inner face', label: 'Width', entry: '2500 mm', width: 2541.868, depth: 449.918 },
  ] as const)(
    'stores the size that shows a $label of $entry at the $face, holds the other measure and the count, as one undo step',
    async ({ face, label, entry, width, depth }) => {
      const { session } = renderBayInspector(BOW)
      await chooseFace(face)

      await enter(label, entry)

      const stored = storedBay(session)
      expect(Math.abs((stored?.width ?? Number.NaN) - width)).toBeLessThan(TOLERANCE_MM)
      expect(Math.abs((stored?.depth ?? Number.NaN) - depth)).toBeLessThan(TOLERANCE_MM)
      expect(stored?.segments).toBe(5)
      act(() => session.undo())
      expect(storedBay(session)).toEqual(BOW)
      expect(session.canUndo()).toBe(false)
    },
  )

  it('shows the message of the bow for a typed width that stores a bow deeper than half its width', async () => {
    const { session } = renderBayInspector(BOW)

    // The depth stays 431 mm, so a width of 800 mm stores a bow of about 760 by 450.
    await enter('Width', '800 mm')

    expect(screen.getByText(BOW_TOO_DEEP)).toBeInTheDocument()
    expect(storedBay(session)).toEqual(BOW)
    expect(session.canUndo()).toBe(false)
  })
})

// A window that fills its facet has no width of its own, so it is as wide as the centerline of
// the facet less the jambs at its two ends: 50 mm at the host wall, and 25 mm at a post shared
// with a casement facet. It stands between them, and the face of a facet starts a little before or
// after the centerline does: where the end facet meets the host wall, and where two facets meet.
// The first facet from the left is the one at the left of the room, whichever side of its wall the
// bow projects to.
describe('the window position of a facet of the inspector of a bow', () => {
  it.each([
    { side: 'positive', face: 'Outer face', facet: 'Facet 1', position: '0.028' },
    { side: 'negative', face: 'Outer face', facet: 'Facet 1', position: '0.028' },
    { side: 'positive', face: 'Outer face', facet: 'Facet 2', position: '0.036' },
    { side: 'positive', face: 'Inner face', facet: 'Facet 1', position: '0.072' },
    { side: 'positive', face: 'Inner face', facet: 'Facet 3', position: '0.014' },
  ] as const)(
    'reads $position from the left end of the $face of $facet for a bow on the $side side',
    async ({ side, face, facet, position }) => {
      renderBayInspector(sampleBowBay({ side }))
      const user = userEvent.setup()
      await user.click(screen.getByRole('button', { name: face }))

      await user.selectOptions(screen.getByLabelText('Facet'), facet)

      expect(screen.getByLabelText('Window position')).toHaveValue(position)
    },
  )
})
