import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { southBay } from '../../../core/bay/bay-house-test-support'
import { SAMPLE_WINDOW, sampleBoxBay } from '../../../core/bay/bay-test-support'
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

const NARROW = { ...SAMPLE_WINDOW, width: 400 }

function withNarrowWindows(bay: Bay): Bay {
  return { ...bay, facets: [{ window: NARROW }, { window: NARROW }, { window: NARROW }] }
}

async function showFacet(name: string, face: 'Outer face' | 'Inner face'): Promise<void> {
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: face }))
  await user.selectOptions(screen.getByLabelText('Facet'), name)
}

// A window 400 mm wide stands in the middle of its facet. The face of a side does not start where
// the centerline of the side starts: at the host wall it starts inside the centerline end, and at
// the front corner it starts beyond it, by amounts that depend on the angle of the side and on
// which face is read. The sample bay is on the negative side of its wall, so its left side is the
// facet at the end of the wall, and the left end of that facet face is its corner on the host wall.
describe('the window position of a side facet of a bay inspector', () => {
  it.each([
    { facet: 'Left side', face: 'Outer face', position: '0.193' },
    { facet: 'Left side', face: 'Inner face', position: '0.255' },
    { facet: 'Right side', face: 'Outer face', position: '0.255' },
    { facet: 'Right side', face: 'Inner face', position: '0.193' },
  ] as const)(
    'measures a centered window of a 45 degree bay from the left end of the $face of the $facet',
    async ({ facet, face, position }) => {
      renderBayInspector(withNarrowWindows(southBay()))

      await showFacet(facet, face)

      expect(screen.getByLabelText('Window position')).toHaveValue(position)
    },
  )

  // A side of the sample box bay is 450 mm long and has 150 mm between its jambs, so a window
  // 100 mm wide fits it and is drawn as it is stored.
  it.each([
    { facet: 'Left side', position: '0.1' },
    { facet: 'Right side', position: '0.25' },
  ] as const)(
    'measures a centered window of the $facet of a box bay from the left end of the outer face',
    async ({ facet, position }) => {
      const window = { ...SAMPLE_WINDOW, width: 100 }
      const facets = [{ window }, { window }, { window }]
      renderBayInspector(sampleBoxBay({ side: 'negative', facets }))

      await showFacet(facet, 'Outer face')

      expect(screen.getByLabelText('Window position')).toHaveValue(position)
    },
  )

  it('stores no offset for a position typed where a centered window stands on a side facet', async () => {
    const { session } = renderBayInspector(withNarrowWindows(southBay()))
    await showFacet('Left side', 'Outer face')

    await enter('Window position', '193.19 mm')

    expect(storedBay(session)?.facets?.[2]?.window?.offset).toBeCloseTo(0, 1)
  })
})

// No command stores a depth of 0, but a file edited by hand can, and the inspector is where the
// user repairs it. It opens on the left side, which has no length and so draws no window.
describe('the inspector of a bay that a file gives a depth of 0', () => {
  const WITHOUT_DEPTH = [southBay({ depth: 0 }), sampleBoxBay({ side: 'negative', depth: 0 })]

  it.each(WITHOUT_DEPTH)(
    'shows the $type with a blank window position for its left side',
    (bay) => {
      renderBayInspector(bay)

      expect(screen.getByLabelText('Window position')).toHaveValue('')
    },
  )

  it.each(WITHOUT_DEPTH)(
    'shows the $type with a window position that is a number for its front',
    async (bay) => {
      renderBayInspector(bay)

      await showFacet('Front', 'Outer face')

      const position = screen.getByLabelText<HTMLInputElement>('Window position').value
      expect(position).toMatch(/^-?\d+(\.\d+)?$/)
    },
  )
})
