import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { RoofGutter } from '../../../core'
import { pressEnterIn, typeInto } from '../field-entry-test-support'
import {
  TERNE_GUTTER,
  gutterGroup,
  onEverySide,
  roofWithGutters,
  storedGutters,
} from './roof-gutter-inspector-test-support'
import { renderRoofInspector } from './roof-inspector-two-plane-test-support'

afterEach(cleanup)

const DIFFER = 'The gutters differ by side. Edit each one under "By side".'
const NORTH_WIDTH = 'North side gutter width'
const NORTH_DEPTH = 'North side gutter depth'
const MM_PER_FOOT = 304.8

/** Renders the roof in an imperial project, with "By side" open. */
async function renderInFeet(gutters: Record<string, RoofGutter>) {
  const rendered = renderRoofInspector(roofWithGutters(gutters), { units: 'imperial' })
  const summary = within(gutterGroup()).getByText('By side', { selector: 'summary' })
  if (!summary.closest('details')!.open) await userEvent.setup().click(summary)
  return rendered
}

describe('Roof inspector gutter sizes typed in feet', () => {
  // 200 mm shows as 0.656 ft and 125 mm as 0.41 ft.
  it.each([
    { side: NORTH_WIDTH, shared: 'Gutter width', away: '0.5', shown: '0.656' },
    { side: NORTH_DEPTH, shared: 'Gutter depth', away: '0.3', shown: '0.41' },
  ])(
    'store the size of the neighbors when $shown is typed back into $side',
    async ({ side, shared, away, shown }) => {
      const { session } = await renderInFeet(onEverySide(TERNE_GUTTER))

      await typeInto(side, away)
      expect(within(gutterGroup()).getByText(DIFFER)).toBeInTheDocument()
      await typeInto(side, shown)

      expect(storedGutters(session.getProject())).toStrictEqual(onEverySide(TERNE_GUTTER))
      expect(within(gutterGroup()).queryByText(DIFFER)).not.toBeInTheDocument()
      expect(within(gutterGroup()).getByLabelText(shared)).toHaveValue(shown)
    },
  )

  // 180 mm shows as 0.591 ft, so the typed value lies above the stored one.
  it.each([
    { label: NORTH_WIDTH, text: '0.591', neighbor: { width: 180 } },
    { label: NORTH_DEPTH, text: '0.427', neighbor: { depth: 130 } },
  ])(
    'store the exact size of another gutter when $text rounds to it in $label',
    async ({ label, text, neighbor }) => {
      const south = { ...TERNE_GUTTER, ...neighbor }
      const north: RoofGutter = { kind: 'box', width: 175, depth: 90, liner: 'copper' }
      const { session } = await renderInFeet({ south, north })

      await typeInto(label, text)

      expect(storedGutters(session.getProject())).toStrictEqual({
        south,
        north: { ...north, ...neighbor },
      })
    },
  )

  it('store the nearest size when two gutters are within the rounding of the field', async () => {
    const south = TERNE_GUTTER
    const east = { ...TERNE_GUTTER, width: 199.95 }
    const north: RoofGutter = { ...TERNE_GUTTER, width: 175 }
    const { session } = await renderInFeet({ south, east, north })

    // 0.656 ft is 199.9488 mm.
    await typeInto(NORTH_WIDTH, '0.656')

    expect(storedGutters(session.getProject())).toStrictEqual({ south, east, north: east })
  })

  it('leave the roof as it was on Enter in an untouched field of one side', async () => {
    const { session } = await renderInFeet(onEverySide(TERNE_GUTTER))

    await pressEnterIn(NORTH_WIDTH)

    expect(storedGutters(session.getProject())).toStrictEqual(onEverySide(TERNE_GUTTER))
    expect(session.canUndo()).toBe(false)
  })

  it.each([
    { label: NORTH_WIDTH, text: '0.654', part: 'width' as const },
    { label: NORTH_WIDTH, text: '0.658', part: 'width' as const },
    { label: NORTH_DEPTH, text: '0.408', part: 'depth' as const },
    { label: NORTH_DEPTH, text: '0.412', part: 'depth' as const },
  ])(
    'keep $text in $label as typed, beyond the rounding of the neighbors',
    async ({ label, text, part }) => {
      const { session } = await renderInFeet(onEverySide(TERNE_GUTTER))

      await typeInto(label, text)

      expect(storedGutters(session.getProject())['north']?.[part]).toBeCloseTo(
        Number(text) * MM_PER_FOOT,
      )
      expect(screen.getByLabelText(label)).toHaveValue(text)
    },
  )
})
