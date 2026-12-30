import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  addWall,
  builtinPalettes,
  clearSurfacePaint,
  deriveSceneGraph,
  roomSurfaceKey,
  roomSurfaceRef,
  solidTreatment,
  type Point,
} from '../../core'
import {
  LEFT_POINT,
  RIGHT_POINT,
  roomNodeAt,
  twoRoomProject,
} from '../../core/commands/testing/room-finish-fixtures'
import { GROUND_FLOOR_ID } from '../../core/commands/testing/room-record-fixtures'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { renderInspectorOn } from './inspector-test-support'

afterEach(cleanup)

const SWATCHES = Object.values(builtinPalettes.entries).flatMap((palette) => palette.colors)
const COLOR_NAMES = new Set(SWATCHES.map((swatch) => swatch.name))
const QUERY = 'blue'

function renderWithLeftRoomSelected() {
  const project = twoRoomProject()
  const rendered = renderInspectorOn(project)
  const select = (point: Point) =>
    act(() => {
      rendered.selection.select(elementRefOf(roomNodeAt(project, point).id))
    })
  select(LEFT_POINT)
  return { ...rendered, select }
}

type Rendered = ReturnType<typeof renderWithLeftRoomSelected>

function search(): HTMLElement {
  return screen.getByLabelText('Search colors')
}

function listedChips(): HTMLElement[] {
  return screen
    .getAllByRole('button')
    .filter((button) => COLOR_NAMES.has(button.getAttribute('aria-label') ?? ''))
}

function namesOf(chips: HTMLElement[]): (string | null)[] {
  return chips.map((chip) => chip.getAttribute('aria-label'))
}

function firstListedChip() {
  const [chip] = listedChips()
  const swatch = SWATCHES.find((candidate) => candidate.name === chip?.getAttribute('aria-label'))
  if (chip === undefined || swatch === undefined) throw new Error('expected a listed color chip')
  return { chip, color: swatch.color }
}

function floorKeysOfRooms({ session }: Rendered): string[] {
  return Object.keys(session.getProject().paint ?? {}).filter((key) =>
    key.startsWith('room-floor:'),
  )
}

/** Types in "Search colors" and picks the first chip that stays listed. */
async function pickFilteredColor(user: ReturnType<typeof userEvent.setup>) {
  const input = search()
  await user.type(input, QUERY)
  const listed = namesOf(listedChips())
  const { chip } = firstListedChip()
  await user.click(chip)
  return { input, listed, chip }
}

describe('Inspector of a room whose id changes', () => {
  it('keeps the search, the filtered chips, and the focus through the first color', async () => {
    const user = userEvent.setup()
    const rendered = renderWithLeftRoomSelected()
    const unfilteredCount = listedChips().length

    const { input, listed, chip } = await pickFilteredColor(user)

    expect(floorKeysOfRooms(rendered)).toHaveLength(1)
    expect(search()).toBe(input)
    expect(input).toHaveValue(QUERY)
    expect(listed.length).toBeLessThan(unfilteredCount)
    expect(namesOf(listedChips())).toEqual(listed)
    expect(chip).toHaveFocus()
  })

  it('stores a typed name and the color with the one click that leaves the name', async () => {
    const user = userEvent.setup()
    const rendered = renderWithLeftRoomSelected()
    const { chip, color } = firstListedChip()
    await user.type(screen.getByLabelText('Name'), 'Parlor')

    await user.click(chip)

    const { roomRecords = [], paint = {} } = rendered.session.getProject()
    expect(roomRecords.map((record) => record.name)).toEqual(['Parlor'])
    expect(floorKeysOfRooms(rendered)).toEqual([
      roomSurfaceKey('room-floor', roomRecords[0]?.id ?? ''),
    ])
    expect(paint[floorKeysOfRooms(rendered)[0] ?? '']).toEqual(
      solidTreatment(color, expect.any(String)),
    )
  })

  it('keeps the search through the undo and the redo of the first color', async () => {
    const user = userEvent.setup()
    const rendered = renderWithLeftRoomSelected()
    const { input } = await pickFilteredColor(user)

    act(() => {
      rendered.session.undo()
    })

    expect(floorKeysOfRooms(rendered)).toEqual([])
    expect(search()).toBe(input)
    expect(input).toHaveValue(QUERY)

    act(() => {
      rendered.session.redo()
    })

    expect(floorKeysOfRooms(rendered)).toHaveLength(1)
    expect(search()).toBe(input)
    expect(input).toHaveValue(QUERY)
  })

  it('keeps the search when a new wall gives the recorded room other faces', async () => {
    const user = userEvent.setup()
    const rendered = renderWithLeftRoomSelected()
    await user.click(firstListedChip().chip)
    const input = search()
    await user.type(input, QUERY)
    const selected = rendered.selection.getSelectedElements()

    act(() => {
      rendered.session.dispatch(addWall(GROUND_FLOOR_ID, { x: 0, y: 1500 }, { x: 2000, y: 1500 }))
    })

    const { rooms } = deriveSceneGraph(rendered.session.getProject())
    expect(rooms.filter((room) => room.floorId === GROUND_FLOOR_ID)).toHaveLength(3)
    expect(rendered.selection.getSelectedElements()).toEqual(selected)
    expect(search()).toBe(input)
    expect(input).toHaveValue(QUERY)
  })

  it('keeps the search when a room that got other faces then loses its record', async () => {
    const user = userEvent.setup()
    const rendered = renderWithLeftRoomSelected()
    await user.click(firstListedChip().chip)
    const input = search()
    await user.type(input, QUERY)
    const selected = rendered.selection.getSelectedElements()
    act(() => {
      rendered.session.dispatch(addWall(GROUND_FLOOR_ID, { x: 0, y: 1500 }, { x: 2000, y: 1500 }))
    })
    const { rooms } = deriveSceneGraph(rendered.session.getProject())
    const node = rooms.find((room) => elementRefOf(room.id).id === selected[0]?.id)
    if (node === undefined) throw new Error('expected the selected room to remain')

    act(() => {
      rendered.session.dispatch(clearSurfacePaint(roomSurfaceRef('room-floor', node)))
    })

    expect(rendered.session.getProject().roomRecords ?? []).toEqual([])
    expect(rendered.selection.getSelectedElements()).not.toEqual(selected)
    expect(search()).toBe(input)
    expect(input).toHaveValue(QUERY)
  })
})

describe('Inspector of a room when the change is not only the id', () => {
  it('starts afresh when another room is selected', async () => {
    const user = userEvent.setup()
    const rendered = renderWithLeftRoomSelected()
    const input = search()
    await user.type(input, QUERY)

    rendered.select(RIGHT_POINT)

    expect(search()).not.toBe(input)
    expect(search()).toHaveValue('')
  })

  it('shows the typed name, and nothing once the naming is undone', async () => {
    const user = userEvent.setup()
    const rendered = renderWithLeftRoomSelected()
    await user.type(screen.getByLabelText('Name'), 'Parlor{Enter}')
    expect(screen.getByLabelText('Name')).toHaveValue('Parlor')

    act(() => {
      rendered.session.undo()
    })

    expect(screen.getByLabelText('Name')).toHaveValue('')
  })
})
