import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BAY_MESSAGES, type Bay } from '../../../core'
import { southBay } from '../../../core/bay/bay-house-test-support'
import {
  BOW_WINDOW,
  SAMPLE_GLAZING,
  SAMPLE_WINDOW,
  sampleBowBay,
  sampleBoxBay,
} from '../../../core/bay/bay-test-support'
import { bayWithWindowsOfEachKind } from './bay-facet-windows-test-support'
import { enter, lockButton, renderBayInspector, storedBay } from './bay-inspector-test-support'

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
const TOO_WIDE_FRONT_WINDOW = { ...SAMPLE_WINDOW, width: 1500 }
const TOO_WIDE_FRONT = southBay({
  facets: [
    { window: { ...SAMPLE_WINDOW } },
    { window: TOO_WIDE_FRONT_WINDOW },
    { window: { ...SAMPLE_WINDOW } },
  ],
})
// The middle facet of the sample bow has 472 mm between its two posts, and its casement window
// fits there. A double-hung sash takes a post of 100 mm and not 50 mm at each end, which leaves
// 422 mm.
const BOW_FACET = { window: { ...BOW_WINDOW } }
const FITTING_BOW_FACET = sampleBowBay({
  facets: [BOW_FACET, BOW_FACET, { window: { ...BOW_WINDOW, width: 450 } }, BOW_FACET, BOW_FACET],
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
    'locking two sides that would cross at the angle of the left side',
    {
      bay: UNEQUAL_SIDES,
      message: BAY_MESSAGES.frontTooShort,
      press: () => userEvent.setup().click(lockButton()),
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
    'choosing a type whose wider posts leave too little room for a window that fits its facet',
    {
      bay: FITTING_BOW_FACET,
      message: BAY_MESSAGES.windowTooWideForTheFacet,
      press: async () => {
        const user = userEvent.setup()
        await user.selectOptions(screen.getByLabelText('Facet'), 'Facet 3')
        await user.selectOptions(screen.getByLabelText('Window type'), 'double-hung-window')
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

  it('leaves the lock released after a refused press of it', async () => {
    renderBayInspector(UNEQUAL_SIDES)

    await userEvent.setup().click(lockButton())

    expect(lockButton()).toHaveAttribute('aria-pressed', 'false')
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

  it('stores another type for a window that no longer fits its facet, without a message', async () => {
    const { session } = renderBayInspector(TOO_WIDE_FRONT)
    const user = userEvent.setup()
    await user.selectOptions(screen.getByLabelText('Facet'), 'Front')

    await user.selectOptions(screen.getByLabelText('Window type'), 'casement-window')

    const window = { ...TOO_WIDE_FRONT_WINDOW, type: 'casement-window' }
    expect(storedBay(session)?.facets?.[1]).toEqual({ window })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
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

describe('the alert of a refused side angle when the lock is pressed', () => {
  it('clears with the refused entry, and the field shows the left angle again', async () => {
    const user = userEvent.setup()
    const { session } = renderBayInspector()
    await user.click(lockButton())
    await enter('Right side angle', '5')
    expect(screen.getByRole('alert')).toBeVisible()

    await user.click(lockButton())

    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByLabelText('Right side angle')).toHaveValue('45')
    expect(session.canUndo()).toBe(false)
    expect(storedBay(session)?.sideAngle).toBe(45)
  })

  it('does not stand when the entry is still uncommitted as the lock is pressed', async () => {
    const user = userEvent.setup()
    renderBayInspector()
    await user.click(lockButton())
    await user.clear(screen.getByLabelText('Right side angle'))
    await user.type(screen.getByLabelText('Right side angle'), '5')

    await user.click(lockButton())

    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('clears for a bay that stores two side angles', async () => {
    const user = userEvent.setup()
    renderBayInspector()
    await user.click(lockButton())
    await enter('Right side angle', '60')
    await enter('Right side angle', '5')
    expect(screen.getByRole('alert')).toBeVisible()

    await user.click(lockButton())

    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByLabelText('Right side angle')).toHaveValue('45')
  })

  it('stays for a refused angle of the left side, whose entry the lock does not drop', async () => {
    const user = userEvent.setup()
    renderBayInspector()
    await user.click(lockButton())
    await enter('Left side angle', '5')
    expect(screen.getByRole('alert')).toBeVisible()

    await user.click(lockButton())

    expect(lockButton()).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText('Left side angle')).toHaveValue('5')
    expect(screen.getByRole('alert')).toBeVisible()
  })
})
