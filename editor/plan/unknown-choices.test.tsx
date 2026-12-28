import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  OPENING_KIND_ID,
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  roomTarget,
  setRoomPeriod,
  setRoomPurpose,
  setRoomStyle,
  type Project,
  type ProjectCommand,
} from '../../core'
import { renderElementInspector } from '../elements/element-editor-test-support'
import { openingEditor } from '../elements/opening/opening-editor'
import { RoomPeriodEditor } from './room-period-editor'
import { RoomPurposeEditor } from './room-purpose-editor'
import { RoomStyleEditor } from './room-style-editor'

afterEach(cleanup)

const UNKNOWN_DOOR = 'door-from-a-plugin'
const TARGET = roomTarget({ id: 'room:record:parlor', recordId: 'parlor' })

type Dispatch = (command: ProjectCommand) => void

const optionsOf = (list: HTMLElement) => within(list).getAllByRole<HTMLOptionElement>('option')

// A registry may hold a choice named "Unknown", so the added option is told by its parenthesis.
const unknownOptions = () =>
  screen.queryAllByRole('option', { name: /^Unknown \(| \(not listed\)$/ })

/** An invented plan of one long wall with one door of the type on it. */
function projectWithDoor(type: string): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: 0, y: 0 }, { x: 8000, y: 0 }, { id: 'south' })
  const door = createOpening({
    id: 'door',
    type,
    hostWallId: wall.id,
    position: 2000,
    width: 813,
    height: 2032,
    sillHeight: 0,
  })
  project.floors = [{ ...createFloor('Ground', { id: 'ground', walls: [wall] }), openings: [door] }]
  return project
}

function showDoor(type: string) {
  const { session } = renderElementInspector(openingEditor, {
    project: projectWithDoor(type),
    element: { kind: OPENING_KIND_ID, id: 'door' },
  })
  const storedType = () => session.getProject().floors[0]?.openings[0]?.type
  return { session, storedType, list: screen.getByLabelText('Opening type') }
}

describe('the type list of an opening', () => {
  it('shows a stored type that it does not hold after the known ones and sends nothing', () => {
    const { session, storedType, list } = showDoor(UNKNOWN_DOOR)

    expect(list).toHaveValue(UNKNOWN_DOOR)
    expect(list).toHaveDisplayValue(`Unknown (${UNKNOWN_DOOR})`)
    const last = optionsOf(list).at(-1)
    expect(last).toHaveTextContent(`Unknown (${UNKNOWN_DOOR})`)
    expect(last?.parentElement).toBe(list)
    expect(storedType()).toBe(UNKNOWN_DOOR)
    expect(session.canUndo()).toBe(false)
  })

  it('stores the first door picked from the list as one change and drops the unknown one', async () => {
    const { session, storedType, list } = showDoor(UNKNOWN_DOOR)
    const firstDoor = optionsOf(screen.getByRole('group', { name: 'Doors' }))[0]!

    expect(firstDoor.selected).toBe(false)

    await userEvent.setup().selectOptions(list, firstDoor)

    expect(storedType()).toBe(firstDoor.value)
    expect(optionsOf(list).map((option) => option.value)).not.toContain(UNKNOWN_DOOR)
    act(() => session.undo())
    expect(storedType()).toBe(UNKNOWN_DOOR)
    expect(session.canUndo()).toBe(false)
  })

  it('names a registered type of another category after the known ones and sends nothing', () => {
    const { session, storedType, list } = showDoor('straight-stair')

    expect(list).toHaveValue('straight-stair')
    expect(list).toHaveDisplayValue('Straight Stair')
    const last = optionsOf(list).at(-1)
    expect(last).toHaveTextContent(/^Straight Stair$/)
    expect(last?.parentElement).toBe(list)
    expect(storedType()).toBe('straight-stair')
    expect(session.canUndo()).toBe(false)
  })

  it('adds no option for a type that it holds', () => {
    const { list } = showDoor('single-swing-door')

    expect(list).toHaveValue('single-swing-door')
    expect(unknownOptions()).toEqual([])
  })
})

interface RoomList {
  label: string
  cleared: string
  stored: string
  shown: string
  known: string
  clearing: ProjectCommand
  editor: (value: string | undefined, dispatch: Dispatch) => ReactElement
}

const ROOM_LISTS: readonly RoomList[] = [
  {
    label: 'Purpose',
    cleared: 'Untagged',
    stored: 'cloakroom',
    shown: 'Unknown (cloakroom)',
    known: 'parlor',
    clearing: setRoomPurpose(TARGET, undefined),
    editor: (value, dispatch) => (
      <RoomPurposeEditor target={TARGET} purpose={value} dispatch={dispatch} />
    ),
  },
  {
    label: 'Period',
    cleared: 'Inherit (Victorian)',
    stored: 'period-from-a-plugin',
    shown: 'period-from-a-plugin (not listed)',
    known: 'victorian',
    clearing: setRoomPeriod(TARGET, undefined),
    editor: (value, dispatch) => (
      <RoomPeriodEditor target={TARGET} period={value} inherited="victorian" dispatch={dispatch} />
    ),
  },
  {
    label: 'Style',
    cleared: 'Inherit',
    stored: 'style-from-a-plugin',
    shown: 'Unknown (style-from-a-plugin)',
    known: 'queen-anne',
    clearing: setRoomStyle(TARGET, undefined),
    editor: (value, dispatch) => (
      <RoomStyleEditor
        target={TARGET}
        style={value === undefined ? undefined : { styleId: value }}
        dispatch={dispatch}
      />
    ),
  },
]

describe.each(ROOM_LISTS)('the $label list of a room', (room) => {
  it('shows a stored choice that it does not hold after the known ones and sends nothing', () => {
    const dispatch = vi.fn()
    render(room.editor(room.stored, dispatch))

    const list = screen.getByLabelText(room.label)
    expect(list).toHaveValue(room.stored)
    expect(list).toHaveDisplayValue(room.shown)
    expect(optionsOf(list).at(-1)).toHaveTextContent(room.shown)
    expect(dispatch).not.toHaveBeenCalled()
  })

  it(`sends the clearing of the choice when ${room.cleared} is picked over an unknown one`, async () => {
    const dispatch = vi.fn()
    render(room.editor(room.stored, dispatch))

    const list = screen.getByLabelText(room.label)
    expect(list).not.toHaveDisplayValue(room.cleared)

    await userEvent.setup().selectOptions(list, room.cleared)

    const { type, params } = room.clearing
    expect(dispatch).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ type, params }))
  })

  it.each([
    { what: 'a choice that it holds', value: room.known },
    { what: 'a room with no choice of its own', value: undefined },
  ])('adds no option for $what', ({ value }) => {
    render(room.editor(value, vi.fn()))

    expect(screen.getByLabelText(room.label)).toHaveValue(value ?? '')
    expect(unknownOptions()).toEqual([])
  })
})
