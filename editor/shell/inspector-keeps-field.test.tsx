import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import {
  OPENING_KIND_ID,
  ROOM_RECORD_ID_PREFIX,
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  deriveRooms,
  setOpeningType,
  type ElementRef,
  type Project,
  type Wall,
} from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { buildFurniture } from '../plan/furniture-inspector-test-support'
import { renderInspectorOn } from './inspector-test-support'

afterEach(cleanup)

const SIDE_MM = 4000
const SECOND_LEFT_MM = 10000

/** A square room of walls `<id>1` to `<id>4`. */
function square(id: string, left: number): Wall[] {
  const corners = [
    { x: left, y: 0 },
    { x: left + SIDE_MM, y: 0 },
    { x: left + SIDE_MM, y: SIDE_MM },
    { x: left, y: SIDE_MM },
  ]
  return corners.map((from, index) =>
    createWall(from, corners[(index + 1) % corners.length]!, { id: `${id}${index + 1}` }),
  )
}

function recordOf(id: string, name: string, walls: Wall[]) {
  const [room] = deriveRooms(walls)
  if (room === undefined) throw new Error('expected the closed wall loop to derive one room')
  return {
    id,
    floorId: 'g',
    boundary: room.wallIds.map((wallId) => ({ wallId })),
    name,
    ceilingHeight: 2400,
  }
}

function windowOn(id: string, hostWallId: string, width: number) {
  return createOpening({ id, type: 'casement-window', hostWallId, position: 2000, width })
}

/** An invented metric plan with two of each element whose inspector takes typed text. */
function buildProject(): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  const west = square('west', 0)
  const east = square('east', SECOND_LEFT_MM)
  const floor = createFloor('G', { id: 'g', walls: [...west, ...east] })
  floor.openings = [windowOn('win-a', 'west1', 600), windowOn('win-b', 'east1', 750)]
  floor.furniture = [
    buildFurniture({ id: 'f1', name: 'Chair' }),
    buildFurniture({ id: 'f2', name: 'Stool' }),
  ]
  project.floors = [floor]
  project.roomRecords = [recordOf('parlor', 'Parlor', west), recordOf('study', 'Study', east)]
  return project
}

const WINDOW: ElementRef = { kind: OPENING_KIND_ID, id: 'win-a' }
const SECOND_WINDOW: ElementRef = { kind: OPENING_KIND_ID, id: 'win-b' }
const WALL = elementRefOf('wall:west1')
const SECOND_WALL = elementRefOf('wall:east1')
const ROOM = elementRefOf(ROOM_RECORD_ID_PREFIX + 'parlor')
const SECOND_ROOM = elementRefOf(ROOM_RECORD_ID_PREFIX + 'study')
const PIECE = elementRefOf('furniture:f1')
const SECOND_PIECE = elementRefOf('furniture:f2')

function showSelected(element: ElementRef) {
  const user = userEvent.setup()
  const rendered = renderInspectorOn(buildProject())
  act(() => rendered.selection.select(element))
  const floor = () => rendered.session.getProject().floors[0]!
  return { ...rendered, user, floor }
}

function unitButton(label: string, unit: string): HTMLElement {
  const picker = screen.getByRole('group', { name: `${label} unit` })
  return within(picker).getByRole('button', { name: unit })
}

/** Picks centimeters for the field, then types the value over its text and presses Enter. */
async function enterInCentimeters(user: UserEvent, label: string, typed: string) {
  await user.click(unitButton(label, 'cm'))
  const field = screen.getByLabelText(label)
  await user.clear(field)
  await user.type(field, `${typed}{Enter}`)
  return field
}

type Floor = ReturnType<ReturnType<typeof showSelected>['floor']>

interface LengthEntry {
  label: string
  kind: string
  element: ElementRef
  typed: string
  millimeters: number
  storedMm: (floor: Floor, project: Project) => number | undefined
}

const LENGTH_ENTRIES: LengthEntry[] = [
  {
    ...{ label: 'Width', kind: 'window', element: WINDOW, typed: '90', millimeters: 900 },
    storedMm: (floor) => floor.openings[0]?.width,
  },
  {
    ...{ label: 'Height', kind: 'window', element: WINDOW, typed: '110', millimeters: 1100 },
    storedMm: (floor) => floor.openings[0]?.height,
  },
  {
    ...{ label: 'Sill height', kind: 'window', element: WINDOW, typed: '50', millimeters: 500 },
    storedMm: (floor) => floor.openings[0]?.sillHeight,
  },
  {
    ...{ label: 'Thickness', kind: 'wall', element: WALL, typed: '30', millimeters: 300 },
    storedMm: (floor) => floor.walls[0]?.thickness,
  },
  {
    ...{ label: 'Ceiling height', kind: 'room', element: ROOM, typed: '260', millimeters: 2600 },
    storedMm: (_floor, project) => project.roomRecords?.[0]?.ceilingHeight,
  },
]

describe('a length field after Enter applies its value', () => {
  it.each(LENGTH_ENTRIES)(
    'keeps the focus and the picked unit in $label of a $kind',
    async ({ label, element, typed, millimeters, storedMm }) => {
      const { user, session, floor } = showSelected(element)

      const field = await enterInCentimeters(user, label, typed)

      expect(screen.getByLabelText(label)).toBe(field)
      expect(field).toHaveFocus()
      expect(field).toHaveValue(typed)
      expect(unitButton(label, 'cm')).toHaveAttribute('aria-pressed', 'true')
      expect(storedMm(floor(), session.getProject())).toBeCloseTo(millimeters, 6)
    },
  )

  it('reads the next width of a window in the picked unit', async () => {
    const { user, floor } = showSelected(WINDOW)
    await enterInCentimeters(user, 'Width', '90')

    const field = screen.getByLabelText('Width')
    await user.clear(field)
    await user.type(field, '95{Enter}')

    expect(floor().openings[0]?.width).toBeCloseTo(950, 6)
  })

  it('shows the width that an undo restores, in the picked unit', async () => {
    const { user, session } = showSelected(WINDOW)
    await enterInCentimeters(user, 'Width', '90')

    act(() => session.undo())

    expect(screen.getByLabelText('Width')).toHaveValue('60')
    expect(unitButton('Width', 'cm')).toHaveAttribute('aria-pressed', 'true')
  })
})

const TAB_LIMIT = 20

describe('Tab from a field that applies its value', () => {
  it('goes on through the inspector to the next field', async () => {
    const { user, floor } = showSelected(WINDOW)
    const width = screen.getByLabelText('Width')
    await user.clear(width)
    await user.type(width, '0.9')

    const height = () => screen.getByLabelText('Height')
    for (
      let presses = 0;
      presses < TAB_LIMIT && document.activeElement !== height();
      presses += 1
    ) {
      await user.tab()
      expect(document.body).not.toHaveFocus()
    }

    expect(height()).toHaveFocus()
    expect(floor().openings[0]?.width).toBeCloseTo(900, 6)
  })
})

describe('the type of an opening', () => {
  it('keeps the focus after another type is chosen', async () => {
    const { user, floor } = showSelected(WINDOW)
    const select = screen.getByRole('combobox', { name: /opening type/i })

    await user.selectOptions(select, 'picture-window')

    expect(screen.getByRole('combobox', { name: /opening type/i })).toBe(select)
    expect(select).toHaveFocus()
    expect(floor().openings[0]?.type).toBe('picture-window')
  })

  it('keeps the picked unit of "Width" when the type changes', async () => {
    const { user, session } = showSelected(WINDOW)
    await user.click(unitButton('Width', 'cm'))

    act(() => session.dispatch(setOpeningType('g', 'win-a', 'picture-window')))

    expect(unitButton('Width', 'cm')).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('a name field after Enter applies its value', () => {
  it.each<[string, ElementRef]>([
    ['furniture piece', PIECE],
    ['room', ROOM],
  ])('keeps the focus in "Name" of a %s, so Backspace edits the text', async (_kind, element) => {
    const { user } = showSelected(element)
    const field = screen.getByLabelText('Name')
    await user.clear(field)

    await user.type(field, 'Bench{Enter}')

    expect(screen.getByLabelText('Name')).toBe(field)
    expect(field).toHaveFocus()
    await user.keyboard('{Backspace}')
    expect(field).toHaveValue('Benc')
  })

  it('shows the old name of a room in the same field after an undo', async () => {
    const { user, session } = showSelected(ROOM)
    const field = screen.getByLabelText('Name')
    await user.clear(field)
    await user.type(field, 'Library{Enter}')

    act(() => session.undo())

    expect(screen.getByLabelText('Name')).toBe(field)
    expect(field).toHaveFocus()
    expect(field).toHaveValue('Parlor')
  })
})

describe('the sub-purpose of a room after Enter applies it', () => {
  it('keeps the focus in the same field, also after an undo', async () => {
    const { user, session } = showSelected(ROOM)
    const field = screen.getByLabelText('Sub-purpose')

    await user.type(field, 'Cold pantry{Enter}')
    expect(session.getProject().roomRecords?.[0]?.subPurpose).toBe('Cold pantry')
    act(() => session.undo())

    expect(screen.getByLabelText('Sub-purpose')).toBe(field)
    expect(field).toHaveFocus()
    expect(field).toHaveValue('')
  })
})

describe('another selected element', () => {
  it.each([
    { kind: 'window', label: 'Width', first: WINDOW, second: SECOND_WINDOW },
    { kind: 'wall', label: 'Thickness', first: WALL, second: SECOND_WALL },
    { kind: 'room', label: 'Name', first: ROOM, second: SECOND_ROOM },
    { kind: 'room', label: 'Sub-purpose', first: ROOM, second: SECOND_ROOM },
    { kind: 'furniture piece', label: 'Name', first: PIECE, second: SECOND_PIECE },
  ])(
    'of the $kind kind shows its own $label, not the text half typed for the first one',
    async ({ label, first, second }) => {
      const { user, selection } = showSelected(second)
      const own = screen.getByLabelText<HTMLInputElement>(label).value
      act(() => selection.select(first))
      await user.type(screen.getByLabelText(label), '7')

      act(() => selection.select(second))

      expect(screen.getByLabelText(label)).toHaveValue(own)
    },
  )
})
