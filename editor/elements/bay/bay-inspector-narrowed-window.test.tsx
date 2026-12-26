import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BAY_MESSAGES, setBay, type Bay, type BayFacetWindow } from '../../../core'
import { HOUSE_FLOOR_ID, southBay } from '../../../core/bay/bay-house-test-support'
import { SAMPLE_WINDOW } from '../../../core/bay/bay-test-support'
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

type Face = 'Outer face' | 'Inner face'
type Size = Pick<BayFacetWindow, 'width' | 'offset'>

// At a width of 2100 mm the front of the sample bay is 900 mm long and 600 mm between its jambs.
// Its face is 962 mm long outside and 838 mm inside, so a window drawn over all of the 600 mm
// starts 181 mm in from the left end outside and 119 mm in from it inside.
function bayWithFront(size: Size, width = 2100): Bay {
  const front = { window: { ...SAMPLE_WINDOW, ...size } }
  return southBay({
    width,
    facets: [{ window: SAMPLE_WINDOW }, front, { window: SAMPLE_WINDOW }],
  })
}

async function showFront(bay: Bay, face: Face = 'Outer face') {
  const { session } = renderBayInspector(bay)
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: face }))
  await user.selectOptions(screen.getByLabelText('Facet'), 'Front')
  return session
}

const position = () => screen.getByLabelText('Window position')
const storedFront = (session: Awaited<ReturnType<typeof showFront>>) =>
  storedBay(session)?.facets?.[1]?.window

const TOO_WIDE = { width: 900 }
const TOO_WIDE_AND_OFF = { width: 700, offset: 100 }
const OFF_ITS_FACET = { width: 500, offset: -200 }

describe('the window position of a facet window that no longer fits', () => {
  it.each([
    { size: TOO_WIDE, face: 'Outer face', shown: '0.181' },
    { size: TOO_WIDE, face: 'Inner face', shown: '0.119' },
    { size: TOO_WIDE_AND_OFF, face: 'Outer face', shown: '0.181' },
    { size: TOO_WIDE_AND_OFF, face: 'Inner face', shown: '0.119' },
    { size: OFF_ITS_FACET, face: 'Outer face', shown: '0.281' },
    { size: OFF_ITS_FACET, face: 'Inner face', shown: '0.219' },
  ] as const)(
    'reads the drawn window from the $face for the stored $size',
    async ({ size, face, shown }) => {
      await showFront(bayWithFront(size), face)

      expect(position()).toHaveValue(shown)
    },
  )

  it('leaves the stored window as it is, and a wider bay shows the full window again', async () => {
    const session = await showFront(bayWithFront({ width: 800 }))

    expect(position()).toHaveValue('0.181')
    expect(storedFront(session)).toEqual({ ...SAMPLE_WINDOW, width: 800 })
    expect(session.canUndo()).toBe(false)

    act(() => void session.dispatch(setBay(HOUSE_FLOOR_ID, 'bay-1', { width: 2400 })))

    expect(position()).toHaveValue('0.231')
  })
})

describe('a position typed for a drawn window that has room to move', () => {
  // The stored offset of 200 mm is drawn at 50 mm, so the window starts at the left end of the
  // 600 mm between the jambs, and can start up to 100 mm further right.
  it.each([
    { entry: '200 mm', shown: '0.2', offset: 31.07 },
    { entry: '250 mm', shown: '0.25', offset: -18.93 },
    { entry: '281 mm', shown: '0.281', offset: -49.93 },
  ])('moves the window to $entry and reads it back', async ({ entry, shown, offset }) => {
    const session = await showFront(bayWithFront({ width: 500, offset: 200 }))
    expect(position()).toHaveValue('0.181')

    await enter('Window position', entry)

    expect(position()).toHaveValue(shown)
    expect(position()).not.toHaveAccessibleDescription()
    expect(storedFront(session)?.offset).toBeCloseTo(offset, 1)
  })
})

describe('a position typed where the drawn window cannot stand', () => {
  it.each([
    { what: 'a window over all of its facet', size: TOO_WIDE, entry: '200 mm' },
    { what: 'a stored offset too large, by 30 mm', size: TOO_WIDE_AND_OFF, entry: '151 mm' },
    { what: 'a stored offset too large, by 100 mm', size: TOO_WIDE_AND_OFF, entry: '81 mm' },
    {
      what: 'a window with room, past the jamb',
      size: { width: 500, offset: 200 },
      entry: '131 mm',
    },
  ])('is refused in the field: $what', async ({ size, entry }) => {
    const bay = bayWithFront(size)
    const session = await showFront(bay)

    await enter('Window position', entry)

    expect(position()).toHaveAccessibleDescription(BAY_MESSAGES.windowOffTheFacet)
    expect(storedBay(session)).toEqual(bay)
    expect(session.canUndo()).toBe(false)
  })
})

// At a width of 1500 mm the front is 300 mm long, which leaves nothing between its jambs.
const UNDRAWN = [
  { what: 'a window 600 mm wide', size: { width: 600 } },
  { what: 'a window with no width of its own', size: {} },
]

describe('a facet window on a facet too short to draw it', () => {
  it.each(UNDRAWN)('has a blank position: $what', async ({ size }) => {
    await showFront(bayWithFront(size, 1500))

    expect(position()).toHaveValue('')
  })

  // 181 mm is the middle of the face, where the position would be with an offset of 0.
  it.each(UNDRAWN)('refuses a typed position and stores nothing: $what', async ({ size }) => {
    const bay = bayWithFront(size, 1500)
    const session = await showFront(bay)

    await enter('Window position', '181 mm')

    expect(position()).toHaveAccessibleDescription(BAY_MESSAGES.windowOffTheFacet)
    expect(storedBay(session)).toEqual(bay)
    expect(session.canUndo()).toBe(false)
  })

  it('takes a new height', async () => {
    const session = await showFront(bayWithFront({ width: 600 }, 1500))

    await enter('Window height', '1200 mm')

    expect(storedFront(session)).toEqual({ ...SAMPLE_WINDOW, width: 600, height: 1200 })
  })
})
