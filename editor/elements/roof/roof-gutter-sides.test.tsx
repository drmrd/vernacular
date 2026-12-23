import { describe, it, expect, afterEach } from 'vitest'
import { act, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { PeriodId, Roof, RoofGutter } from '../../../core'
import {
  TERNE_GUTTER,
  gutterGroup,
  onEverySide,
  roofWithGutters,
  storedGutters,
  withGutters,
} from './roof-gutter-inspector-test-support'
import { renderRoofInspector } from './roof-inspector-two-plane-test-support'
import { HOUSE_CORNERS, roofOfKinds } from './roof-wall-sides-model-test-support'

afterEach(cleanup)

const POSTWAR_GUTTER: RoofGutter = { kind: 'box', width: 150, depth: 100, liner: 'epdm' }
const OWN_GUTTER: RoofGutter = { kind: 'box', width: 175, depth: 90, liner: 'copper' }

/** Renders the roof in a Victorian house, on a floor that may have a period of its own. */
const renderVictorian = (roof: Roof, floorPeriod?: PeriodId) =>
  renderRoofInspector(roof, {
    period: 'victorian',
    ...(floorPeriod === undefined ? {} : { floorPeriod }),
  })

const bySide = (): HTMLDetailsElement => {
  const summary = within(gutterGroup()).getByText('By side', { selector: 'summary' })
  return summary.closest('details')!
}

async function openBySide(): Promise<void> {
  if (bySide().open) return
  await userEvent.setup().click(within(bySide()).getByText('By side', { selector: 'summary' }))
}

const sideBox = (name: string) => within(bySide()).getByRole('checkbox', { name })

async function pressSide(name: string): Promise<void> {
  await openBySide()
  await userEvent.setup().click(sideBox(name))
}

describe('Roof inspector "By side" part', () => {
  it.each([
    { label: 'the roof has no gutter', gutters: {} },
    { label: 'every eave has the same gutter', gutters: onEverySide(TERNE_GUTTER) },
    { label: 'some eaves have the same gutter', gutters: { east: TERNE_GUTTER } },
  ])('is closed while $label', ({ gutters }) => {
    renderVictorian(roofWithGutters(gutters))

    expect(bySide()).not.toHaveAttribute('open')
  })

  it('is open while the gutters differ', () => {
    renderVictorian(roofWithGutters({ south: TERNE_GUTTER, north: OWN_GUTTER }))

    expect(bySide()).toHaveAttribute('open')
  })

  it('lists one checkbox for each eave side, named as in "Against a wall"', async () => {
    const kinds = ['eave', 'eave', 'gable', 'eave', 'abutting'] as const
    const roof = roofOfKinds(HOUSE_CORNERS, kinds)
    const [south, , , north] = roof.outline
    renderVictorian(withGutters(roof, { [south!.id]: TERNE_GUTTER, [north!.id]: TERNE_GUTTER }))

    await openBySide()

    const boxes = within(bySide()).getAllByRole('checkbox')
    expect(boxes).toHaveLength(3)
    expect(boxes[0]).toHaveAccessibleName('South side')
    expect(boxes[1]).toHaveAccessibleName('East side')
    expect(boxes[2]).toHaveAccessibleName('North side 2')
    expect(boxes.map((box) => (box as HTMLInputElement).checked)).toEqual([true, false, true])
  })
})

describe('Roof inspector "By side" checkboxes', () => {
  it.each([
    {
      label: 'the gutter that the other eaves share',
      gutters: { south: OWN_GUTTER, east: OWN_GUTTER },
      added: OWN_GUTTER,
    },
    {
      label: 'the gutter of the period when the others differ',
      gutters: { south: OWN_GUTTER, east: TERNE_GUTTER },
      added: TERNE_GUTTER,
    },
    { label: 'the gutter of the period when there is no other', gutters: {}, added: TERNE_GUTTER },
  ])('give the one checked side $label', async ({ gutters, added }) => {
    const { session } = renderVictorian(roofWithGutters(gutters))
    const before = storedGutters(session.getProject())

    await pressSide('North side')

    expect(storedGutters(session.getProject())).toStrictEqual({ ...before, north: added })
    expect(sideBox('North side')).toBeChecked()
    act(() => session.undo())
    expect(storedGutters(session.getProject())).toStrictEqual(before)
    expect(session.canUndo()).toBe(false)
  })

  it('take the period of the floor that holds the roof', async () => {
    const { session } = renderVictorian(roofWithGutters(), 'postwar')

    await pressSide('West side')

    expect(storedGutters(session.getProject())).toStrictEqual({ west: POSTWAR_GUTTER })
  })

  it('take the gutter off the one unchecked side', async () => {
    const { session } = renderVictorian(roofWithGutters(onEverySide(OWN_GUTTER)))

    await pressSide('East side')

    expect(storedGutters(session.getProject())).toStrictEqual({
      south: OWN_GUTTER,
      north: OWN_GUTTER,
      west: OWN_GUTTER,
    })
    expect(sideBox('East side')).not.toBeChecked()
    expect(
      screen.getByRole('checkbox', { name: 'Box gutters on all eaves' }),
    ).toBePartiallyChecked()
    act(() => session.undo())
    expect(storedGutters(session.getProject())).toStrictEqual(onEverySide(OWN_GUTTER))
    expect(session.canUndo()).toBe(false)
  })
})
