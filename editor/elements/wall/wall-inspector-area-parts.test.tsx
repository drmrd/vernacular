import { describe, expect, it } from 'vitest'
import { act, screen, within } from '@testing-library/react'
import {
  addFinishRegion,
  assignSurfaceTreatment,
  colorFromHex,
  finishRegionRef,
  solidTreatment,
  type FaceSpan,
  type FinishRegionPart,
  type Point,
} from '../../../core'
import { regionKey, wainscotParts } from '../../../core/commands/testing/finish-region-fixture'
import {
  LEFT_POINT,
  PARTITION_WALL_ID,
  roomNodeAt,
  twoRoomProject,
} from '../../../core/commands/testing/room-finish-fixtures'
import { GROUND_FLOOR_ID } from '../../../core/commands/testing/room-record-fixtures'
import type { EditorSession } from '../../../session'
import { installFakeClock, typingUser } from '../../plan/live-field-test-support'
import { click } from '../room/room-inspector-areas-test-support'
import { renderWalls, seededRegion } from './wall-inspector-areas-test-support'

installFakeClock()

const SOUTH_WALL = `${GROUND_FLOOR_ID}-south`
const NORTH_WALL = `${GROUND_FLOOR_ID}-north`
const EAST_WALL = `${GROUND_FLOOR_ID}-east`
const FULL_HEIGHT = { bottom: { from: 'bottom', mm: 0 }, top: { from: 'top', mm: 0 } } as const
const MIDDLE_PANEL = {
  from: { from: 'center', mm: -600 },
  to: { from: 'center', mm: 600 },
} as const
const [WAINSCOT] = wainscotParts()
const STRIPE = { bottom: { from: 'bottom', mm: 900 }, top: { from: 'bottom', mm: 1050 } }
const FRIEZE = { bottom: { from: 'top', mm: 450 }, top: { from: 'top', mm: 0 } }

/**
 * Stores an area with these parts in the room at the point, or on the outside of the ground story,
 * and opens a wall on it.
 */
function openArea(parts: readonly FinishRegionPart[], at: Point | 'outside', wallId: string) {
  const rendered = renderWalls(twoRoomProject())
  const { session } = rendered
  const target =
    at === 'outside'
      ? { kind: 'story-exterior' as const, floorId: GROUND_FLOOR_ID }
      : { kind: 'room' as const, room: roomNodeAt(session.getProject(), at) }
  act(() => {
    session.dispatch(addFinishRegion({ id: 'dado', name: 'Dado', parts, target }))
  })
  rendered.selectWall(wallId, finishRegionRef(seededRegion(session, 'Dado')))
  return rendered
}

/** The partition opened on a wainscot of the left room. */
const openedOnAWainscot = () => openArea(wainscotParts(), LEFT_POINT, PARTITION_WALL_ID)

const partsOf = (session: EditorSession) => seededRegion(session, 'Dado').parts

async function addPart(label: string): Promise<void> {
  await click(screen.getByRole('button', { name: 'Add a part' }))
  await click(screen.getByRole('menuitem', { name: new RegExp(`^${label}`) }))
}

const partGroup = () => screen.queryByRole('group', { name: 'Part' })

const partButton = (number: number) =>
  within(screen.getByRole('group', { name: 'Part' })).getByRole('button', {
    name: `Part ${String(number)}, a band on the walls`,
  })

/** The group holds this many parts, and only the one with this number is pressed. */
function expectChosenPart(chosen: number, of: number): void {
  const buttons = within(screen.getByRole('group', { name: 'Part' })).getAllByRole('button')
  expect(buttons).toHaveLength(of)
  buttons.forEach((_, index) => {
    const pressed = String(index + 1 === chosen)
    expect(partButton(index + 1)).toHaveAttribute('aria-pressed', pressed)
  })
}

const from = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'From' })

function undo(session: EditorSession): void {
  act(() => {
    session.undo()
  })
}

describe('a part added to an area of a wall', () => {
  it('joins the end, is chosen, and leaves with one undo for a part that is there', async () => {
    const { session } = openedOnAWainscot()

    await addPart('Stripe')

    expect(partButton(2)).toHaveFocus()

    await addPart('Frieze')

    expect(partsOf(session)).toMatchObject([WAINSCOT, STRIPE, FRIEZE])
    expectChosenPart(3, 3)
    expect(from()).toHaveValue('450')

    undo(session)

    expect(partsOf(session)).toMatchObject([WAINSCOT, STRIPE])
    expectChosenPart(2, 2)
    expect(from()).toHaveValue('900')

    undo(session)

    expect(partsOf(session)).toEqual(wainscotParts())
    expect(partGroup()).not.toBeInTheDocument()
    expect(from()).toHaveValue('0')
  })
})

describe('"Remove this part"', () => {
  it('removes the chosen part in one undo step and goes to the one before it', async () => {
    const { session } = openedOnAWainscot()
    const paint = solidTreatment(colorFromHex('#9aa583'), 'satin')
    act(() => {
      session.dispatch(
        assignSurfaceTreatment(finishRegionRef(seededRegion(session, 'Dado')), paint),
      )
    })
    await addPart('Stripe')
    await addPart('Frieze')
    await click(partButton(2))
    const before = partsOf(session)

    await click(screen.getByRole('button', { name: 'Remove this part' }))

    expect(partsOf(session)).toEqual([before[0], before[2]])
    expect(session.getProject().paint?.[regionKey('dado')]).toEqual(paint)
    expectChosenPart(1, 2)
    expect(partButton(1)).toHaveFocus()
    expect(from()).toHaveValue('0')

    undo(session)

    expect(partsOf(session)).toEqual(before)
  })

  it('goes to the part that is now first when the first one is removed', async () => {
    const { session } = openedOnAWainscot()
    await addPart('Stripe')
    await addPart('Frieze')
    await click(partButton(1))

    await click(screen.getByRole('button', { name: 'Remove this part' }))

    expect(partsOf(session)).toMatchObject([STRIPE, FRIEZE])
    expectChosenPart(1, 2)
    expect(partButton(1)).toHaveFocus()
    expect(from()).toHaveValue('900')
  })

  it('leaves an area of one part with no choice of a part', async () => {
    const { session } = openedOnAWainscot()
    await addPart('Stripe')

    await click(screen.getByRole('button', { name: 'Remove this part' }))

    expect(partsOf(session)).toEqual(wainscotParts())
    expect(partGroup()).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove this part' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add a part' })).toHaveFocus()
    expect(from()).toHaveValue('0')
  })
})

describe('a shape of one wall added to an area that names no wall', () => {
  it('starts on the wall that is open', async () => {
    const { session } = openArea(wainscotParts(), LEFT_POINT, NORTH_WALL)
    expect(screen.getAllByRole('checkbox')[0]).not.toHaveAccessibleName('North wall')

    await addPart('Accent panel')

    const onTheOpenWall = { kind: 'faces', spans: [{ wallId: NORTH_WALL, side: 'left' }] }
    expect(partsOf(session)).toMatchObject([WAINSCOT, { run: onTheOpenWall }])
  })
})

/** A band of full height on these walls, each on the side that is its left. */
function bandOnWalls(...spans: Omit<FaceSpan, 'side'>[]): FinishRegionPart {
  const onTheLeft = spans.map((span) => ({ ...span, side: 'left' as const }))
  return { kind: 'band', run: { kind: 'faces', spans: onTheLeft }, ...FULL_HEIGHT }
}

/** The walls that the only part of the area names. */
function wallsNamed(session: EditorSession): string[] {
  const [part] = partsOf(session)
  if (part?.kind !== 'band' || part.run.kind !== 'faces') throw new Error('expected listed walls')
  return part.run.spans.map(({ wallId }) => wallId).sort()
}

const NOT_DRAWN = /so it is not drawn there/

/** An area that names a foreign wall, the wall it is opened from, and the wall then chosen. */
interface LostWall {
  scope: string
  at: Point | 'outside'
  wallId: string
  part: FinishRegionPart
  line: RegExp
  chosen: string
}

describe('the line of a part that names a wall which its scope does not have', () => {
  it('goes when another wall is chosen under "Wall"', async () => {
    const panel = bandOnWalls({ wallId: EAST_WALL, ...MIDDLE_PANEL })
    const { session } = openArea([panel], LEFT_POINT, PARTITION_WALL_ID)
    expect(screen.getByText(NOT_DRAWN)).toBeVisible()

    await typingUser().selectOptions(screen.getByRole('combobox', { name: 'Wall' }), 'North wall')

    expect(screen.queryByText(NOT_DRAWN)).not.toBeInTheDocument()
    expect(wallsNamed(session)).toEqual([NORTH_WALL])
  })

  it.each<LostWall>([
    {
      scope: 'a room',
      at: LEFT_POINT,
      wallId: PARTITION_WALL_ID,
      part: bandOnWalls({ wallId: EAST_WALL }, { wallId: SOUTH_WALL }),
      line: /a wall that is not in this room/,
      chosen: 'North wall',
    },
    {
      scope: 'the outside',
      at: 'outside',
      wallId: SOUTH_WALL,
      part: bandOnWalls({ wallId: PARTITION_WALL_ID }),
      line: /a wall that has no outside face on this story/,
      chosen: 'South wall',
    },
  ])('goes when a wall of $scope is chosen in the checklist', async (lost) => {
    openArea([lost.part], lost.at, lost.wallId)
    expect(screen.getByText(lost.line)).toBeVisible()

    await click(screen.getByRole('checkbox', { name: lost.chosen }))

    expect(screen.queryByText(lost.line)).not.toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: lost.chosen })).toBeChecked()
  })
})

describe('"All walls" for a part whose walls are all lost', () => {
  it('covers every wall of the room', async () => {
    const lost = bandOnWalls({ wallId: EAST_WALL })
    const { session } = openArea([lost], LEFT_POINT, PARTITION_WALL_ID)

    await click(screen.getByRole('button', { name: 'All walls' }))

    expect(partsOf(session)).toEqual([{ kind: 'band', run: { kind: 'all' }, ...FULL_HEIGHT }])
    const boxes = screen.getAllByRole('checkbox')
    expect(boxes).toHaveLength(4)
    boxes.forEach((box) => expect(box).toBeChecked())
  })
})
