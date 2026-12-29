import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import type { CeilingPoint } from '../../../core'
import { installFakeClock } from '../../plan/live-field-test-support'
import { button } from '../../plan/room-finish-section-test-support'
import { typeAndPause } from '../live-inspector-test-support'
import { addShape } from '../wall/wall-inspector-areas-test-support'
import { click } from './room-inspector-areas-test-support'
import {
  bandOf,
  lineOf,
  outlineCornersOf,
  renderOnCeilingAreas,
} from './room-inspector-ceiling-areas-test-support'

installFakeClock()

const WALL_NAMES = ['East wall', 'North wall', 'South wall', 'West wall']

async function withShape(shape: string) {
  const rendered = await renderOnCeilingAreas()
  await addShape(shape)
  return rendered
}

const textbox = (name: RegExp) => screen.getByRole<HTMLInputElement>('textbox', { name })

const table = () => within(screen.getByRole('table'))

/** The two lengths of the first corner: along its wall, and then out from the wall. */
function firstCornerFields(): [HTMLInputElement, HTMLInputElement] {
  const name = /corner 1\b/i
  const [along, out, ...others] = table().getAllByRole<HTMLInputElement>('textbox', { name })
  if (along === undefined || out === undefined || others.length > 0) {
    throw new Error('expected two lengths for the first corner')
  }
  return [along, out]
}

const firstOf = ([corner]: readonly CeilingPoint[]) => corner!

describe('the fields of a border', () => {
  it('show its walls and its depth, and store a typed depth in one undo step', async () => {
    const { session } = await withShape('Border')
    expect(button('All walls')).toHaveAttribute('aria-pressed', 'true')
    expect(textbox(/depth/i)).toHaveValue('450')

    await typeAndPause(textbox(/depth/i), '600')

    expect(bandOf(session).depthMm).toBe(600)
    session.undo()
    expect(bandOf(session).depthMm).toBe(450)
  })
})

describe('the fields of a division', () => {
  it('show each end with its wall and its distance along it', async () => {
    await withShape('Divide the ceiling')

    expect(textbox(/south wall/i)).toHaveValue('0')
    expect(textbox(/north wall/i)).toHaveValue('0')
    expect(screen.getByDisplayValue('South wall')).toBeInTheDocument()
    expect(screen.getByDisplayValue('North wall')).toBeInTheDocument()
  })

  it('move the end that a distance is typed for, and not the other', async () => {
    const { session } = await withShape('Divide the ceiling')
    const before = lineOf(session)

    await typeAndPause(textbox(/north wall/i), '500')

    const { from, to } = lineOf(session)
    expect(from).toEqual(before.from)
    expect(to.wallId).toBe('north')
    expect(Math.abs(to.along.mm)).toBe(500)
  })

  it('take the other side of the line with "Other side"', async () => {
    const { session } = await withShape('Divide the ceiling')
    const before = lineOf(session)

    await click(button('Other side'))

    expect(lineOf(session)).toEqual({ from: before.to, to: before.from })
  })
})

describe('the fields of a panel', () => {
  it('are a table of its corners, each with its wall and two lengths', async () => {
    const { session } = await withShape('Panel')

    const shown = table()
      .getAllByDisplayValue(/ wall$/)
      .map((choice) => (choice as HTMLSelectElement).selectedOptions[0]?.textContent ?? '')

    expect(shown.sort()).toEqual(WALL_NAMES)
    expect(outlineCornersOf(session)).toHaveLength(4)
    const { wallId } = firstOf(outlineCornersOf(session))
    for (const field of firstCornerFields()) {
      expect(field).toHaveValue('600')
      expect(field).toHaveAccessibleName(new RegExp(`${wallId} wall`, 'i'))
    }
  })

  it('store a typed distance from the wall', async () => {
    const { session } = await withShape('Panel')
    const before = firstOf(outlineCornersOf(session))

    await typeAndPause(firstCornerFields()[1], '700')

    expect(firstOf(outlineCornersOf(session))).toEqual({ ...before, inMm: 700 })
  })

  it('store a typed distance along the wall', async () => {
    const { session } = await withShape('Panel')
    const before = firstOf(outlineCornersOf(session))

    await typeAndPause(firstCornerFields()[0], '700')

    const after = firstOf(outlineCornersOf(session))
    expect(after).toMatchObject({ wallId: before.wallId, inMm: 600 })
    expect(Math.abs(after.along.mm)).toBe(700)
  })
})
