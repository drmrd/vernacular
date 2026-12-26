import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  builtinPalettes,
  roomSurfaceKey,
  solidTreatment,
  surfaceKey,
  createEmptyProject,
  createFloor,
  createWall,
  deriveRooms,
  ROOM_KIND_ID,
  ROOM_RECORD_ID_PREFIX,
  UNSET_PERIOD,
  type PeriodId,
  type Project,
  type Wall,
  type RoomOverride,
} from '../../../core'
import {
  loopFloor,
  PARLOR_RECORD_ID,
  recordOfLoopRoom,
} from '../../../core/commands/testing/room-record-fixtures'
import type { RoomRecord } from '../../../core/model/types'
import { elementRefOf } from '../../../core/elements/element-ref-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { PeriodTags } from './room-inspector'
import { roomEditor } from './room-editor'

afterEach(cleanup)

// The fixture project is imperial and a length field defaults to feet, so
// 2438.4 mm reads as "8".
const EIGHT_FEET_MM = 2438.4
const SQUARE_SIDE_MM = 1000
const SECOND_SQUARE_OFFSET_MM = 5000

function square(left: number): Wall[] {
  const right = left + SQUARE_SIDE_MM
  return [
    createWall({ x: left, y: 0 }, { x: right, y: 0 }),
    createWall({ x: right, y: 0 }, { x: right, y: SQUARE_SIDE_MM }),
    createWall({ x: right, y: SQUARE_SIDE_MM }, { x: left, y: SQUARE_SIDE_MM }),
    createWall({ x: left, y: SQUARE_SIDE_MM }, { x: left, y: 0 }),
  ]
}

function derivedRoomOf(walls: Wall[]) {
  const [room] = deriveRooms(walls)
  if (room === undefined) throw new Error('expected the closed wall loop to derive one room')
  return room
}

function projectWith(walls: Wall[], roomRecords?: readonly RoomRecord[]): Project {
  const project = createEmptyProject({
    name: 'T',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('G', { id: 'g', walls })]
  if (roomRecords !== undefined) project.roomRecords = roomRecords
  return project
}

const SQUARE_RECORD_ID = 'square'

function renderRoom(walls: Wall[], override?: RoomOverride) {
  const room = derivedRoomOf(walls)
  if (override === undefined) {
    return renderElementInspector(roomEditor, {
      project: projectWith(walls),
      element: elementRefOf(room.id),
    })
  }
  const record: RoomRecord = {
    ...override,
    id: SQUARE_RECORD_ID,
    floorId: 'g',
    boundary: room.wallIds.map((wallId) => ({ wallId })),
  }
  return renderElementInspector(roomEditor, {
    project: projectWith(walls, [record]),
    element: elementRefOf(ROOM_RECORD_ID_PREFIX + SQUARE_RECORD_ID),
  })
}

describe('Room editor inspector section', () => {
  it('shows the name and the ceiling height of the room', () => {
    renderRoom(square(0), { name: 'Pantry', ceilingHeight: EIGHT_FEET_MM })

    expect(screen.getByLabelText('Name')).toHaveValue('Pantry')
    expect(screen.getByLabelText('Ceiling height')).toHaveValue('8')
  })

  it('shows the ceiling height of the room record', () => {
    const floor = loopFloor('g')
    const project = projectWith(floor.walls)
    project.floors = [floor]
    project.roomRecords = [{ ...recordOfLoopRoom(floor), ceilingHeight: EIGHT_FEET_MM }]

    renderElementInspector(roomEditor, {
      project,
      element: elementRefOf(ROOM_RECORD_ID_PREFIX + PARLOR_RECORD_ID),
    })

    expect(screen.getByLabelText('Ceiling height')).toHaveValue('8')
  })

  it('shows the purpose, the period, and the style fields under "Character and period"', () => {
    renderRoom(square(0), {
      purpose: 'kitchen',
      periodOverride: 'victorian',
      styleOverride: { styleId: 'craftsman' },
    })

    expect(screen.getByText('Character and period')).toBeInTheDocument()
    expect(screen.getByLabelText('Purpose')).toHaveValue('kitchen')
    expect(screen.getByLabelText('Period')).toHaveValue('victorian')
    expect(screen.getByLabelText('Style')).toHaveValue('craftsman')
  })

  it('shows the finish controls and no note on a floor of two rooms', () => {
    renderRoom([...square(0), ...square(SECOND_SQUARE_OFFSET_MM)])

    expect(screen.getByRole('group', { name: 'Applies to' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Surface' })).toBeInTheDocument()
    expect(screen.queryByText(/This floor holds/)).not.toBeInTheDocument()
  })

  it('names a built-in period and style in the tags', () => {
    renderRoom(square(0), {
      periodOverride: 'victorian',
      styleOverride: { styleId: 'craftsman' },
    })

    const tags = screen.getAllByRole('listitem').map((tag) => tag.textContent)
    expect(tags).toEqual(['Victorian', 'Craftsman'])
  })

  it('tags a room with its style alone while its period is not set', () => {
    renderRoom(square(0), {
      periodOverride: UNSET_PERIOD,
      styleOverride: { styleId: 'craftsman' },
    })

    const tags = screen.getAllByRole('listitem').map((tag) => tag.textContent)
    expect(tags).toEqual(['Craftsman'])
  })

  it('shows no tag for a room that has no style while its period is not set', () => {
    renderRoom(square(0), { periodOverride: UNSET_PERIOD })

    expect(screen.getByLabelText('Period')).toBeInTheDocument()
    expect(screen.queryAllByRole('listitem')).toEqual([])
  })

  it.each(['modern', 'constructor'])(
    'shows no tag for the room period "%s", which the registry does not list',
    (periodOverride) => {
      renderRoom(square(0), { periodOverride })

      expect(screen.getByLabelText('Period')).toBeInTheDocument()
      expect(screen.queryAllByRole('listitem')).toEqual([])
    },
  )

  it('shows nothing when the room has no node', () => {
    renderElementInspector(roomEditor, {
      project: projectWith(square(0)),
      element: { kind: ROOM_KIND_ID, id: 'missing' },
    })

    expect(screen.queryByLabelText('Name')).not.toBeInTheDocument()
    expect(screen.queryByText('Character and period')).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Applies to' })).not.toBeInTheDocument()
  })
})

describe('Room editor finish of one room', () => {
  const [storyColor, roomColor] = Object.values(builtinPalettes.entries)[0]!.colors
  const storyKey = surfaceKey({ kind: 'floor', floorId: 'g' })
  const roomKey = roomSurfaceKey('room-floor', SQUARE_RECORD_ID)

  function renderSquareRoom(paint: NonNullable<Project['paint']>) {
    const walls = square(0)
    const room = derivedRoomOf(walls)
    const record: RoomRecord = {
      id: SQUARE_RECORD_ID,
      floorId: 'g',
      boundary: room.wallIds.map((wallId) => ({ wallId })),
    }
    const project = projectWith(walls, [record])
    project.paint = paint
    return renderElementInspector(roomEditor, {
      project,
      element: elementRefOf(ROOM_RECORD_ID_PREFIX + SQUARE_RECORD_ID),
    })
  }

  function chip(name: string) {
    return screen.getByRole('button', { name })
  }

  it('shows the finish of the story on a room that has none of its own', () => {
    renderSquareRoom({ [storyKey]: solidTreatment(storyColor!.color, 'matte') })

    expect(
      screen.getByText('This room uses the finish of all rooms on this floor.'),
    ).toBeInTheDocument()
    expect(chip(storyColor!.name)).toHaveAttribute('aria-pressed', 'true')
  })

  it('shows the own finish of a room over that of its story', () => {
    renderSquareRoom({
      [storyKey]: solidTreatment(storyColor!.color, 'matte'),
      [roomKey]: solidTreatment(roomColor!.color, 'matte'),
    })

    expect(screen.getByText('This room has its own floor finish.')).toBeInTheDocument()
    expect(chip(roomColor!.name)).toHaveAttribute('aria-pressed', 'true')
  })

  it('gives a picked color to the room and not to its story', async () => {
    const user = userEvent.setup()
    const { session } = renderSquareRoom({})

    await user.click(chip(storyColor!.name))

    expect(session.getProject().paint).toEqual({
      [roomKey]: solidTreatment(storyColor!.color, 'matte'),
    })
  })
})

function renderRoomInVictorianProject(floorPeriod?: PeriodId) {
  const floor = loopFloor('g')
  const project = projectWith(floor.walls)
  project.meta.period = 'victorian'
  // The other floor comes first, so it is the active one and the room is not on it.
  project.floors = [
    { ...createFloor('Other', { id: 'other' }), periodOverride: 'postwar' },
    { ...floor, ...(floorPeriod !== undefined && { periodOverride: floorPeriod }) },
  ]
  project.roomRecords = [{ ...recordOfLoopRoom(floor), periodOverride: 'interwar' }]

  renderElementInspector(roomEditor, {
    project,
    element: elementRefOf(ROOM_RECORD_ID_PREFIX + PARLOR_RECORD_ID),
  })
}

describe('Room editor inherited period', () => {
  it.each([
    ['edwardian', 'Inherit (Edwardian)'],
    [undefined, 'Inherit (Victorian)'],
  ])(
    'names what a room would inherit on a floor with the period override %s',
    (floorPeriod, inherit) => {
      renderRoomInVictorianProject(floorPeriod)

      expect(screen.getByLabelText('Period')).toHaveValue('interwar')
      expect(screen.getByRole('option', { name: inherit })).toHaveValue('')
    },
  )
})

describe('PeriodTags', () => {
  it('shows a period tag chip when periodName is provided', () => {
    render(<PeriodTags periodName="Victorian" styleName={undefined} />)
    expect(screen.getByText('Victorian')).toBeInTheDocument()
    expect(screen.getByText('Victorian')).toHaveClass('inspector__period-tag')
  })

  it('shows both a period and a style chip when both are provided', () => {
    render(<PeriodTags periodName="Victorian" styleName="Queen Anne" />)
    expect(screen.getByText('Victorian')).toBeInTheDocument()
    expect(screen.getByText('Queen Anne')).toBeInTheDocument()
  })

  it('renders nothing when both periodName and styleName are undefined', () => {
    const { container } = render(<PeriodTags periodName={undefined} styleName={undefined} />)
    expect(container.firstChild).toBeNull()
  })
})
