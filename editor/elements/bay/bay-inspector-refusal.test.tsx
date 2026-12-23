import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BAY_MESSAGES } from '../../../core'
import { southBay } from '../../../core/bay/bay-house-test-support'
import { bayWithWindowsOfEachKind } from './bay-facet-windows-test-support'
import { enter, renderBayInspector, storedBay } from './bay-inspector-test-support'

afterEach(cleanup)

// Each entry breaks a rule of the bay. The sample bay is 2400 wide and 600 deep at 45 degrees, and
// its front window is 600 wide on a front 1262 mm long at the outer face.
const REFUSED_ENTRIES = [
  { label: 'Depth', entry: '100 mm', message: BAY_MESSAGES.depthTooSmall },
  { label: 'Width', entry: '300 mm', message: BAY_MESSAGES.widthTooSmall },
  { label: 'Front', entry: '100 mm', message: BAY_MESSAGES.frontTooShort },
  { label: 'Left side angle', entry: '95', message: BAY_MESSAGES.sideAngleOutOfRange },
  // A side shorter than the depth cannot stand on it, so it reads as a square side.
  { label: 'Left side', entry: '300 mm', message: BAY_MESSAGES.sideAngleOutOfRange },
  { label: 'Head height', entry: '0 mm', message: BAY_MESSAGES.headHeightNotPositive },
  {
    label: 'Window height',
    entry: '0 mm',
    message: BAY_MESSAGES.windowHeightNotPositive,
    facet: 'Front',
  },
  { label: 'Window width', entry: '10 mm', message: BAY_MESSAGES.windowTooNarrow, facet: 'Front' },
  {
    label: 'Window position',
    entry: '900 mm',
    message: BAY_MESSAGES.windowOffTheFacet,
    facet: 'Front',
  },
] as const

describe('a value of a bay inspector that a rule refuses', () => {
  it.each(REFUSED_ENTRIES)(
    'shows the message of the rule for "$label" $entry and leaves the bay as it was',
    async (refused) => {
      const { session } = renderBayInspector(bayWithWindowsOfEachKind())
      if ('facet' in refused) {
        await userEvent.setup().selectOptions(screen.getByLabelText('Facet'), refused.facet)
      }

      await enter(refused.label, refused.entry)

      expect(screen.getByText(refused.message)).toBeInTheDocument()
      expect(storedBay(session)).toEqual(bayWithWindowsOfEachKind())
      expect(session.canUndo()).toBe(false)
    },
  )
})

describe('the link of the side angles of a bay inspector', () => {
  const LINK = 'Keep side angles equal'

  it('shows the link off and stores nothing when it is switched off', async () => {
    const { session } = renderBayInspector()

    await userEvent.setup().click(screen.getByLabelText(LINK))

    expect(screen.getByLabelText(LINK)).not.toBeChecked()
    expect(storedBay(session)).toEqual(southBay())
    expect(session.canUndo()).toBe(false)
  })

  it('gives both sides the angle of the left side when it is switched on again', async () => {
    const { session } = renderBayInspector(southBay({ endSideAngle: 60 }))

    await userEvent.setup().click(screen.getByLabelText(LINK))

    expect(storedBay(session)).toEqual(southBay({ sideAngle: 60 }))
    expect(screen.getByLabelText(LINK)).toBeChecked()
  })
})
