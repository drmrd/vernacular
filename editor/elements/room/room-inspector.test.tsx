import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import {
  createEmptyProject,
  createFloor,
  createWall,
  deriveRooms,
  ROOM_ID_PREFIX,
  ROOM_KIND_ID,
  type Project,
  type Wall,
  type RoomOverride,
} from '../../../core'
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

function roomKeyOf(walls: Wall[]): string {
  const [room] = deriveRooms(walls)
  if (room === undefined) throw new Error('expected the closed wall loop to derive one room')
  return room.id.slice(ROOM_ID_PREFIX.length)
}

function projectWith(walls: Wall[], roomOverrides?: Record<string, RoomOverride>): Project {
  const project = createEmptyProject({
    name: 'T',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('G', { id: 'g', walls })]
  project.roomOverrides = roomOverrides
  return project
}

function renderRoom(walls: Wall[], override?: RoomOverride) {
  const key = roomKeyOf(walls)
  return renderElementInspector(roomEditor, {
    project: projectWith(walls, override === undefined ? undefined : { [key]: override }),
    element: elementRefOf(`${ROOM_ID_PREFIX}${key}`),
  })
}

describe('Room editor inspector section', () => {
  it('shows the name and the ceiling height of the room', () => {
    renderRoom(square(0), { name: 'Pantry', ceilingHeight: EIGHT_FEET_MM })

    expect(screen.getByLabelText('Name')).toHaveValue('Pantry')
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

  it('shows the finish section with the number of rooms on the floor of the room', () => {
    renderRoom([...square(0), ...square(SECOND_SQUARE_OFFSET_MM)])

    expect(screen.getByText('Finish (all rooms on this floor)')).toBeInTheDocument()
    expect(screen.getByText(/This floor holds 2 rooms/)).toBeInTheDocument()
  })

  it('names a built-in period and style in the tags', () => {
    renderRoom(square(0), {
      periodOverride: 'victorian',
      styleOverride: { styleId: 'craftsman' },
    })

    const tags = screen.getAllByRole('listitem').map((tag) => tag.textContent)
    expect(tags).toEqual(['Victorian', 'Craftsman'])
  })

  it('shows nothing when the room has no node', () => {
    renderElementInspector(roomEditor, {
      project: projectWith(square(0)),
      element: { kind: ROOM_KIND_ID, id: 'missing' },
    })

    expect(screen.queryByLabelText('Name')).not.toBeInTheDocument()
    expect(screen.queryByText('Character and period')).not.toBeInTheDocument()
    expect(screen.queryByText('Finish (all rooms on this floor)')).not.toBeInTheDocument()
  })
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
