import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import type { CeilingPoint } from '../../../core'
import { installFakeClock, typingUser } from '../../plan/live-field-test-support'
import { button } from '../../plan/room-finish-section-test-support'
import { typeAndPause } from '../live-inspector-test-support'
import { addShape } from '../wall/wall-inspector-areas-test-support'
import { click } from './room-inspector-areas-test-support'
import {
  bandOf,
  endsOf,
  insideOf,
  lineOf,
  outlineCornersOf,
  placesOf,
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

/** The choice of the place that the distance along a wall is measured from. */
const originChoice = (wall: RegExp) =>
  screen.getByRole<HTMLSelectElement>('combobox', { name: wall })

/** The choices of the first corner in the table: its wall, and where its distance is measured from. */
function firstCornerChoices() {
  const choices = table().getAllByRole<HTMLSelectElement>('combobox', { name: /corner 1\b/i })
  const reads = (words: RegExp) => choices.filter((choice) => words.test(shownIn(choice)))
  const [wall, ...walls] = reads(/ wall$/)
  const [origin, ...origins] = reads(/^from the /)
  if (wall === undefined || origin === undefined || walls.length + origins.length > 0) {
    throw new Error('expected one wall and one origin for the first corner')
  }
  return { wall, origin }
}

const shownIn = (choice: HTMLSelectElement) => choice.selectedOptions[0]?.textContent ?? ''

const choose = (choice: HTMLElement, option: string) => typingUser().selectOptions(choice, option)

/** The face of the south and of the north wall of the room is 4900 mm long. */
const HALF_A_LONG_WALL_MM = 2450
/** A face of the room lies this far inside the center line of its wall. */
const FACE_INSIDE_MM = 50

const rounded = (points: readonly { x: number; y: number }[]) =>
  points.map(({ x, y }) => ({ x: Math.round(x), y: Math.round(y) }))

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

  it('leave out a wall that is unchecked, in one undo step', async () => {
    const { session } = await withShape('Border')

    await click(screen.getByRole('checkbox', { name: 'North wall' }))

    expect(bandOf(session)).toMatchObject({
      run: { kind: 'all', except: [{ wallId: 'north' }] },
      depthMm: 450,
    })
    session.undo()
    expect(bandOf(session).run).toEqual({ kind: 'all' })
  })

  it('store where the border starts on a chosen wall, in one undo step', async () => {
    const { session } = await withShape('Border')
    await click(button('Chosen walls'))
    const eastSpan = () => {
      const { run } = bandOf(session)
      if (run.kind !== 'faces') throw new Error('expected a border on chosen walls')
      return run.spans.find(({ wallId }) => wallId === 'east')
    }
    const whole = eastSpan()

    await typeAndPause(textbox(/^East wall, from$/), '500')

    const { from, to } = eastSpan() ?? {}
    expect([from?.mm, to?.mm]).toContain(500)
    expect(bandOf(session).depthMm).toBe(450)
    session.undo()
    expect(eastSpan()).toEqual(whole)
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

  it('put an end on another wall at the distance that its field reads', async () => {
    const { session } = await withShape('Divide the ceiling')
    await typeAndPause(textbox(/north wall/i), '500')
    const before = lineOf(session)

    await choose(screen.getByDisplayValue('North wall'), 'East wall')

    const { from, to } = lineOf(session)
    expect(from).toEqual(before.from)
    expect(to.wallId).toBe('east')
    expect(Math.abs(to.along.mm)).toBe(500)
    expect(textbox(/east wall/i)).toHaveValue('500')
    expect(insideOf(session, 'east', endsOf(session)[1])).toBeCloseTo(FACE_INSIDE_MM)
    session.undo()
    expect(lineOf(session)).toEqual(before)
  })

  it('measure an end from the left of its wall and leave it where it is', async () => {
    const { session } = await withShape('Divide the ceiling')
    const before = lineOf(session)
    const places = rounded(endsOf(session))

    await choose(originChoice(/north wall/i), 'from the left')

    const { from, to } = lineOf(session)
    expect(from).toEqual(before.from)
    expect(to.along.from).not.toBe('center')
    expect(to.along.mm).toBe(HALF_A_LONG_WALL_MM)
    expect(textbox(/north wall/i)).toHaveValue(String(HALF_A_LONG_WALL_MM))
    expect(rounded(endsOf(session))).toEqual(places)
    session.undo()
    expect(lineOf(session)).toEqual(before)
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

  it('put a corner on another wall with the two lengths that its fields read', async () => {
    const { session } = await withShape('Panel')
    const [before, ...others] = outlineCornersOf(session)
    const next = before?.wallId === 'north' ? 'south' : 'north'

    await choose(firstCornerChoices().wall, next === 'north' ? 'North wall' : 'South wall')

    const [after, ...rest] = outlineCornersOf(session)
    expect(after).toMatchObject({ wallId: next, inMm: 600 })
    expect(Math.abs(after?.along.mm ?? 0)).toBe(600)
    expect(rest).toEqual(others)
    for (const field of firstCornerFields()) {
      expect(field).toHaveValue('600')
      expect(field).toHaveAccessibleName(new RegExp(`${next} wall`, 'i'))
    }
    session.undo()
    expect(outlineCornersOf(session)).toEqual([before, ...others])
  })

  it('measure a corner from the middle of its wall and leave it where it is', async () => {
    const { session } = await withShape('Panel')
    const before = outlineCornersOf(session)
    const places = rounded(placesOf(session, before))

    await choose(firstCornerChoices().origin, 'from the middle')

    const [after, ...rest] = outlineCornersOf(session)
    expect(after).toMatchObject({ wallId: before[0]?.wallId, inMm: 600 })
    expect(after?.along.from).toBe('center')
    expect(rest).toEqual(before.slice(1))
    expect(rounded(placesOf(session, outlineCornersOf(session)))).toEqual(places)
  })
})
