import { describe, it, expect, afterEach } from 'vitest'
import { cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { RoofGutter } from '../../../core'
import { gutterGroup, roofWithGutters, storedGutters } from './roof-gutter-inspector-test-support'
import { renderRoofInspector } from './roof-inspector-two-plane-test-support'

afterEach(cleanup)

/** The gutter of the Victorian period. */
const PRESET: RoofGutter = { kind: 'box', width: 200, depth: 125, liner: 'terne' }
const OWN_GUTTER: RoofGutter = { kind: 'box', width: 175, depth: 90, liner: 'copper' }

async function checkAllEaves(): Promise<void> {
  const box = within(gutterGroup()).getByRole('checkbox', { name: 'Box gutters on all eaves' })
  await userEvent.setup().click(box)
}

async function checkNorthSide(): Promise<void> {
  const user = userEvent.setup()
  const summary = within(gutterGroup()).getByText('By side', { selector: 'summary' })
  if (!summary.closest('details')!.open) await user.click(summary)
  await user.click(within(gutterGroup()).getByRole('checkbox', { name: 'North side' }))
}

describe.each([
  { path: 'the all-eaves checkbox', addGutter: checkAllEaves },
  { path: 'the checkbox of one eave', addGutter: checkNorthSide },
])('A new box gutter from $path', ({ addGutter }) => {
  it.each([
    {
      roofGutters: 'one size and two liners',
      other: { liner: 'lead' as const },
      added: { ...OWN_GUTTER, liner: PRESET.liner },
    },
    {
      roofGutters: 'one liner and two widths',
      other: { width: 150 },
      added: { ...PRESET, liner: OWN_GUTTER.liner },
    },
    {
      roofGutters: 'one liner and two depths',
      other: { depth: 100 },
      added: { ...PRESET, liner: OWN_GUTTER.liner },
    },
  ])('takes what is shared of a roof with $roofGutters', async ({ other, added }) => {
    const gutters = { east: OWN_GUTTER, west: { ...OWN_GUTTER, ...other } }
    const { session } = renderRoofInspector(roofWithGutters(gutters), { period: 'victorian' })

    await addGutter()

    expect(storedGutters(session.getProject())['north']).toStrictEqual(added)
  })
})
