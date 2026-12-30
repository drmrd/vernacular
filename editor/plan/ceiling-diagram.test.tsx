import { afterEach, describe, expect, it } from 'vitest'
import { act, screen, within } from '@testing-library/react'
import { GROUND_FLOOR_ID } from '../../core/commands/testing/room-record-fixtures'
import {
  bandOf,
  endsOf,
  outlineCornersOf,
  placesOf,
  renderOnCeilingAreas,
  roomAroundARoom,
} from '../elements/room/room-inspector-ceiling-areas-test-support'
import { keyOn, undo } from '../elements/wall/wall-inspector-area-diagram-test-support'
import { addShape } from '../elements/wall/wall-inspector-areas-test-support'
import type { EditorSession } from '../../session'
import { drag, FACE, restoreDrawingBox, stubDrawingBox } from './face-diagram-test-support'
import { installFakeClock, typingUser } from './live-field-test-support'
import { mountKeyboardOwners } from './selection-keyboard-test-support'

installFakeClock()

const shifted = (key: string): string => `{Shift>}{${key}}{/Shift}`
const PERCENT = 100

const diagram = () => within(screen.getByRole('application', { name: /ceiling/i }))

const corner = (number: number) =>
  diagram().getByRole('button', { name: new RegExp(`^Corner ${String(number)} of \\d+,`) })

/** Where a handle stands, as the pointer helpers of the diagram read a place. */
const onTheDrawing = ({ style }: HTMLElement) => ({
  x: (parseFloat(style.left) / PERCENT) * FACE.widthMm,
  y: (parseFloat(style.bottom) / PERCENT) * FACE.heightMm,
})

async function withShape(shape: string) {
  const rendered = await renderOnCeilingAreas()
  await addShape(shape)
  return rendered
}

const wallsOf = (session: EditorSession) => session.getProject().floors[0]!.walls

function firstCorner(session: EditorSession) {
  const [stored] = outlineCornersOf(session)
  const [place] = placesOf(session, [stored!])
  return { wallId: stored!.wallId, x: place!.x, y: place!.y }
}

/** The corners of each closed ring of a drawn path, as the path writes them. */
function ringsOf(className: string): string[][] {
  const drawing = screen.getByRole('application', { name: /ceiling/i })
  const path = drawing.querySelector(`.${className}`)!.getAttribute('d')!
  return path
    .split('Z')
    .filter((ring) => ring !== '')
    .map((ring) => ring.slice(1).split('L'))
}

describe('the diagram of a ceiling around another room', () => {
  it('ends the room and its areas at the outer faces of the walls inside', async () => {
    await renderOnCeilingAreas(roomAroundARoom())
    await addShape('Panel')

    // The drawing starts at the inner corner of the outer walls, 50 mm in, and y runs down.
    const outerFaces = ['2400 2000', '3900 2000', '3900 900', '2400 900']
    const [, inside] = ringsOf('face-diagram__room')
    expect(new Set(inside)).toEqual(new Set(outerFaces))
    expect(ringsOf('face-diagram__edges').flat()).toEqual(expect.arrayContaining(outerFaces))
  })
})

describe('the diagram of a border', () => {
  it.each([
    ['{ArrowUp}', 460],
    [shifted('ArrowUp'), 550],
  ])('deepens the border from its inner edge with %s', async (keys, depth) => {
    const { session } = await withShape('Border')

    await keyOn(diagram().getAllByRole('slider')[0]!, keys)

    expect(bandOf(session).depthMm).toBe(depth)
  })

  it.each([
    ['north', '{ArrowDown}', 'vertical'],
    ['east', '{ArrowLeft}', 'horizontal'],
  ])('deepens the border into the room from the %s wall with %s', async (wall, key, direction) => {
    const { session } = await withShape('Border')
    const edge = diagram().getByRole('slider', { name: new RegExp(`${wall} wall`, 'i') })
    expect(edge).toHaveAttribute('aria-orientation', direction)
    expect(edge).toHaveAttribute('aria-valuenow', '450')

    await keyOn(edge, key)

    expect(bandOf(session).depthMm).toBe(460)
  })
})

describe('the diagram of a division', () => {
  it('has a handle on each end of the line', async () => {
    await withShape('Divide the ceiling')

    expect(diagram().getByRole('button', { name: /south wall/i })).toBeInTheDocument()
    expect(diagram().getByRole('button', { name: /north wall/i })).toBeInTheDocument()
  })

  it.each([
    ['{ArrowRight}', 10],
    ['{ArrowLeft}', -10],
    [shifted('ArrowRight'), 100],
  ])('moves one end of the line along its wall with %s', async (keys, moved) => {
    const { session } = await withShape('Divide the ceiling')
    const [start, end] = endsOf(session)

    await keyOn(diagram().getByRole('button', { name: /north wall/i }), keys)

    const [kept, carried] = endsOf(session)
    expect(kept).toEqual(start)
    expect(carried.x).toBeCloseTo(end.x + moved, 3)
    expect(carried.y).toBeCloseTo(end.y, 3)
  })
})

describe('the diagram of a panel', () => {
  afterEach(restoreDrawingBox)

  it.each([
    ['{ArrowRight}', 10, 0],
    ['{ArrowUp}', 0, 10],
    [shifted('ArrowRight'), 100, 0],
  ])('moves a corner in the room with %s, on the same wall', async (keys, east, north) => {
    const { session } = await withShape('Panel')
    const before = firstCorner(session)

    await keyOn(corner(1), keys)

    const after = firstCorner(session)
    expect(after.wallId).toBe(before.wallId)
    expect(after.x).toBeCloseTo(before.x + east, 3)
    expect(after.y).toBeCloseTo(before.y + north, 3)
  })

  it('removes the focused corner with Delete and keeps the key from the plan', async () => {
    const { session, selection } = await withShape('Panel')
    mountKeyboardOwners({ session, selection, floorId: GROUND_FLOOR_ID })
    const walls = wallsOf(session)

    await keyOn(corner(2), '{Delete}')

    expect(outlineCornersOf(session)).toHaveLength(3)
    expect(wallsOf(session)).toEqual(walls)
  })

  it('adds a corner with Enter on the edge after a corner', async () => {
    const { session } = await withShape('Panel')
    act(() => corner(1).focus())

    await typingUser().tab()
    await typingUser().keyboard('{Enter}')

    expect(outlineCornersOf(session)).toHaveLength(5)
  })

  it.each([
    { to: 'right', east: 1850, north: 0 },
    { to: 'up', east: 0, north: 1350 },
  ])(
    'moves a corner that is dragged $to as far as the pointer goes, in one undo step',
    async ({ east, north }) => {
      const { session } = await withShape('Panel')
      const before = firstCorner(session)
      const stored = outlineCornersOf(session)
      stubDrawingBox()
      const from = onTheDrawing(corner(1))
      // A plan is drawn to one scale both ways. Corners 1 and 2 of the panel are 3700 mm apart.
      const perMm = (onTheDrawing(corner(2)).x - from.x) / 3700

      drag(corner(1), from, { x: from.x + east * perMm, y: from.y + north * perMm })

      expect(firstCorner(session).wallId).toBe(before.wallId)
      expect(firstCorner(session).x).toBeCloseTo(before.x + east, 0)
      expect(firstCorner(session).y).toBeCloseTo(before.y + north, 0)
      undo(session)
      expect(outlineCornersOf(session)).toEqual(stored)
    },
  )
})
