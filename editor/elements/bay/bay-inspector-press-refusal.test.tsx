import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BAY_MESSAGES, type Bay } from '../../../core'
import { southBay } from '../../../core/bay/bay-house-test-support'
import { SAMPLE_GLAZING, SAMPLE_WINDOW, sampleBoxBay } from '../../../core/bay/bay-test-support'
import { bayWithWindowsOfEachKind } from './bay-facet-windows-test-support'
import { enter, renderBayInspector, storedBay } from './bay-inspector-test-support'

afterEach(cleanup)

// A press is a select, a checkbox, or a button. A rule can refuse the value that it would store,
// and then it shows the message of the rule and leaves the bay as it was, as a typed value does.
interface RefusedPress {
  readonly bay: Bay
  readonly message: string
  readonly press: () => Promise<void>
}

// At 45 degrees a box 1000 deep has two sides that take 2000 of its 1500 width.
const DEEP_BOX = sampleBoxBay({ side: 'negative', width: 1500, depth: 1000 })
// The left side is the end side, at 30 degrees. Both sides at 30 degrees would cross: the bay
// is 1800 wide and 600 deep, and each such side takes about 1039 of the width.
const UNEQUAL_SIDES = southBay({ width: 1800, sideAngle: 80, endSideAngle: 30 })
// A reshape left the front window wider than the front, which a load allows.
const TOO_WIDE_FRONT = southBay({
  facets: [
    { window: { ...SAMPLE_WINDOW } },
    { window: { ...SAMPLE_WINDOW, width: 1500 } },
    { window: { ...SAMPLE_WINDOW } },
  ],
})

// A default window with no height is not a window that a facet can take.
const DEFAULT_WITHOUT_HEIGHT = southBay({ glazing: { ...SAMPLE_GLAZING, height: 0 } })

const REFUSED_PRESSES: ReadonlyArray<[string, RefusedPress]> = [
  [
    'choosing the canted type for a box that is too deep for it',
    {
      bay: DEEP_BOX,
      message: BAY_MESSAGES.frontTooShort,
      press: () => userEvent.setup().selectOptions(screen.getByLabelText('Type'), 'Canted bay'),
    },
  ],
  [
    'linking side angles that would cross at the angle of the left side',
    {
      bay: UNEQUAL_SIDES,
      message: BAY_MESSAGES.frontTooShort,
      press: () => userEvent.setup().click(screen.getByLabelText('Keep side angles equal')),
    },
  ],
  [
    'applying a default window of no height to every facet',
    {
      bay: DEFAULT_WITHOUT_HEIGHT,
      message: BAY_MESSAGES.windowHeightNotPositive,
      press: () =>
        userEvent.setup().click(screen.getByRole('button', { name: 'Apply to all facets' })),
    },
  ],
  [
    'choosing another type for a window that no longer fits its facet',
    {
      bay: TOO_WIDE_FRONT,
      message: BAY_MESSAGES.windowTooWideForTheFacet,
      press: async () => {
        const user = userEvent.setup()
        await user.selectOptions(screen.getByLabelText('Facet'), 'Front')
        await user.selectOptions(screen.getByLabelText('Window type'), 'casement-window')
      },
    },
  ],
]

describe('a press in a bay inspector that a rule refuses', () => {
  it.each(REFUSED_PRESSES)(
    'shows the message of the rule and leaves the bay as it was after %s',
    async (_name, { bay, message, press }) => {
      const { session } = renderBayInspector(bay)

      await press()

      expect(screen.getByText(message)).toBeInTheDocument()
      expect(storedBay(session)).toEqual(bay)
      expect(session.canUndo()).toBe(false)
    },
  )

  it('leaves the side angles unlinked after a refused link', async () => {
    renderBayInspector(UNEQUAL_SIDES)

    await userEvent.setup().click(screen.getByLabelText('Keep side angles equal'))

    expect(screen.getByLabelText('Keep side angles equal')).not.toBeChecked()
  })
})

describe('a press in a bay inspector that no rule refuses', () => {
  it('stores the default window type that is chosen', async () => {
    const { session } = renderBayInspector()

    await userEvent
      .setup()
      .selectOptions(screen.getByLabelText('Default window type'), 'casement-window')

    expect(storedBay(session)?.glazing?.type).toBe('casement-window')
  })

  it('gives a blank facet the default window when its window is switched on', async () => {
    const { session } = renderBayInspector(bayWithWindowsOfEachKind())
    const user = userEvent.setup()
    await user.selectOptions(screen.getByLabelText('Facet'), 'Left side')

    await user.click(screen.getByLabelText('Window'))

    const { type, height, sillHeight } = SAMPLE_GLAZING
    expect(storedBay(session)?.facets?.[2]).toEqual({ window: { type, height, sillHeight } })
  })

  it('removes the window of a facet when its window is switched off', async () => {
    const { session } = renderBayInspector(bayWithWindowsOfEachKind())
    const user = userEvent.setup()
    await user.selectOptions(screen.getByLabelText('Facet'), 'Front')

    await user.click(screen.getByLabelText('Window'))

    expect(storedBay(session)?.facets?.[1]).toEqual({})
  })

  it('gives every facet the default window when it is applied to all, without a message', async () => {
    const { session } = renderBayInspector(bayWithWindowsOfEachKind())

    await userEvent.setup().click(screen.getByRole('button', { name: 'Apply to all facets' }))

    const { type, height, sillHeight } = SAMPLE_GLAZING
    const window = { type, height, sillHeight }
    expect(storedBay(session)?.facets).toEqual([{ window }, { window }, { window }])
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('stores a window height typed for the picked facet', async () => {
    const { session } = renderBayInspector(bayWithWindowsOfEachKind())
    await userEvent.setup().selectOptions(screen.getByLabelText('Facet'), 'Front')

    await enter('Window height', '1200 mm')

    expect(storedBay(session)?.facets?.[1]?.window?.height).toBe(1200)
  })
})
