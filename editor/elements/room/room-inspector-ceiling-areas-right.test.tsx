import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import type { Point, Project } from '../../../core'
import { cornersOf, ring } from '../../plan/face-strip-test-support'
import { installFakeClock, typingUser } from '../../plan/live-field-test-support'
import { keyOn } from '../wall/wall-inspector-area-diagram-test-support'
import { addShape } from '../wall/wall-inspector-areas-test-support'
import {
  clockwiseRoom,
  clockwiseRoomButTheWestWall,
  endsOf,
  lineOf,
  outlineCornersOf,
  placesOf,
  renderOnCeilingAreas,
} from './room-inspector-ceiling-areas-test-support'

installFakeClock()

// The same places as in the five wall room that is drawn counterclockwise.
const LINE_ENDS = ring([2000, 50], [2000, 3349])
const PANEL_CORNERS = ring([650, 650], [3350, 650], [3350, 1731], [2286, 2794], [650, 2467])

const rounded = (points: readonly Point[]) =>
  points.map(({ x, y }) => ({ x: Math.round(x), y: Math.round(y) }))

async function withShape(shape: string, project: Project = clockwiseRoom()) {
  const rendered = await renderOnCeilingAreas(project)
  await addShape(shape)
  return rendered
}

const handle = (name: RegExp) =>
  within(screen.getByRole('application', { name: /ceiling/i })).getByRole('button', { name })

/** Chooses another wall in the first control that reads the name of a wall. */
async function moveToWall(from: string, to: string): Promise<void> {
  await typingUser().selectOptions(screen.getAllByDisplayValue(from)[0]!, to)
}

describe('the shapes of a ceiling in a room that is on the right of its walls', () => {
  it('divide it straight across from the middle of its first wall', async () => {
    const { session } = await withShape('Divide the ceiling')

    const { from, to } = lineOf(session)

    expect([from.side, to.side]).toEqual(['right', 'right'])
    expect(rounded(endsOf(session))).toEqual(LINE_ENDS)
  })

  it('lay a panel along its walls', async () => {
    const { session } = await withShape('Panel')

    const corners = outlineCornersOf(session)

    expect(corners.map(({ side }) => side)).toEqual(Array(PANEL_CORNERS.length).fill('right'))
    expect(cornersOf(rounded(placesOf(session, corners)))).toEqual(cornersOf(PANEL_CORNERS))
  })
})

describe('the diagram of a ceiling in a room that is on the right of its walls', () => {
  it('moves an end of a line along its wall with an arrow key', async () => {
    const { session } = await withShape('Divide the ceiling')

    await keyOn(handle(/north wall/i), '{ArrowRight}')

    // The north wall rises toward the east, by 2 mm in every 10.
    expect(rounded(endsOf(session))).toEqual(ring([2000, 50], [2010, 3351]))
  })

  it.each([
    ['{ArrowRight}', { x: 660, y: 650 }],
    ['{ArrowUp}', { x: 650, y: 660 }],
  ])('moves a corner with %s', async (key, place) => {
    const { session } = await withShape('Panel')

    await keyOn(handle(/^Corner 1 of 5,/), key)

    const [first] = outlineCornersOf(session)
    expect(rounded(placesOf(session, [first!]))).toEqual([place])
  })
})

const OTHER_WALLS = [
  { wall: 'West wall', side: 'left', end: { x: 50, y: 2252 }, corner: { x: 650, y: 2359 } },
  { wall: 'East wall', side: 'right', end: { x: 3950, y: 267 }, corner: { x: 3350, y: 650 } },
]

describe('a point of a ceiling that is moved from a wall with the room on its right', () => {
  it.each(OTHER_WALLS)(
    'stands on the $wall, with the room on its $side, as an end of a line',
    async ({ wall, side, end }) => {
      const { session } = await withShape('Divide the ceiling', clockwiseRoomButTheWestWall())

      await moveToWall('North wall', wall)

      expect(lineOf(session).to.side).toBe(side)
      expect(rounded(endsOf(session))[1]).toEqual(end)
    },
  )

  it.each(OTHER_WALLS)(
    'stands on the $wall, with the room on its $side, as a corner',
    async ({ wall, side, corner }) => {
      const { session } = await withShape('Panel', clockwiseRoomButTheWestWall())

      await moveToWall('South wall', wall)

      const [first] = outlineCornersOf(session)
      expect(first?.side).toBe(side)
      expect(rounded(placesOf(session, [first!]))).toEqual([corner])
    },
  )
})
