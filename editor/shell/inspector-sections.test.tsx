import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  createDimension,
  createStair,
  createWall,
  DEFAULT_IMPERIAL_PREFERENCES,
  deriveRooms,
  DIMENSION_NODE_PREFIX,
  formatAdaptiveLength,
  STAIR_NODE_PREFIX,
  WALL_NODE_PREFIX,
} from '../../core'
import { renderInspector } from './inspector-test-support'
import { elementRefOf } from '../../core/elements/element-ref-test-support'

afterEach(cleanup)

// The fixture project is imperial and a length field defaults to feet, so
// 304.8 mm reads as "1".
const ONE_FOOT_MM = 304.8

function closedRoomWalls() {
  return [
    createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }),
    createWall({ x: 4000, y: 0 }, { x: 4000, y: 3000 }),
    createWall({ x: 4000, y: 3000 }, { x: 0, y: 3000 }),
    createWall({ x: 0, y: 3000 }, { x: 0, y: 0 }),
  ]
}

describe('Inspector sections for one selected element', () => {
  it('shows the thickness field and the finish section for one selected wall', () => {
    const wall = createWall({ x: 0, y: 0 }, { x: 4000, y: 0 })
    const { selection } = renderInspector({ walls: [wall] })
    act(() => {
      selection.select(elementRefOf(`${WALL_NODE_PREFIX}${wall.id}`))
    })

    expect(screen.getByLabelText('Thickness')).toBeInTheDocument()
    expect(screen.getByText('Finish')).toBeInTheDocument()
  })

  it('changes the thickness of the selected wall and of no other wall', async () => {
    const user = userEvent.setup()
    const selected = createWall({ x: 0, y: 0 }, { x: 4000, y: 0 })
    const other = createWall({ x: 0, y: 1000 }, { x: 4000, y: 1000 })
    const otherThickness = other.thickness
    const { selection, session } = renderInspector({ walls: [selected, other] })
    act(() => {
      selection.select(elementRefOf(`${WALL_NODE_PREFIX}${selected.id}`))
    })

    const field = screen.getByLabelText('Thickness')
    await user.clear(field)
    await user.type(field, '1{Enter}')

    const walls = session.getProject().floors[0]?.walls
    expect(walls?.find((wall) => wall.id === selected.id)?.thickness).toBeCloseTo(ONE_FOOT_MM)
    expect(walls?.find((wall) => wall.id === other.id)?.thickness).toBe(otherThickness)
  })

  it('shows the name, the ceiling height, the character fields, and the finish section for one selected room', () => {
    const walls = closedRoomWalls()
    const [room] = deriveRooms(walls)
    if (room === undefined) throw new Error('expected the closed wall loop to derive one room')
    const { selection } = renderInspector({ walls })
    act(() => {
      selection.select(elementRefOf(room.id))
    })

    for (const label of ['Name', 'Ceiling height', 'Purpose', 'Sub-purpose', 'Period', 'Style']) {
      expect(screen.getByLabelText(label)).toBeInTheDocument()
    }
    expect(screen.getByText('Finish (all rooms on this floor)')).toBeInTheDocument()
  })

  it('shows the length of a selected dimension', () => {
    const dimension = createDimension({
      id: 'dim-a',
      start: { x: 0, y: 0 },
      end: { x: 1000, y: 0 },
    })
    const { selection } = renderInspector({ dimensions: [dimension] })
    act(() => {
      selection.select(elementRefOf(`${DIMENSION_NODE_PREFIX}${dimension.id}`))
    })

    expect(
      screen.getByText(formatAdaptiveLength(1000, DEFAULT_IMPERIAL_PREFERENCES)),
    ).toBeInTheDocument()
  })

  it('shows the angle field of a selected stair', () => {
    const stair = createStair({
      id: 's1',
      connection: { fromFloorId: 'g', toFloorId: 'upper' },
    })
    const { selection } = renderInspector({ stairs: [stair] })
    act(() => {
      selection.select(elementRefOf(`${STAIR_NODE_PREFIX}${stair.id}`))
    })

    expect(screen.getByLabelText('Angle (deg)')).toBeInTheDocument()
  })

  it('shows the section of a wall on a floor that is not the active one', () => {
    const upperWall = createWall({ x: 0, y: 0 }, { x: 4000, y: 0 })
    const { selection } = renderInspector({ upperFloor: { walls: [upperWall] } })
    act(() => {
      selection.select(elementRefOf(`${WALL_NODE_PREFIX}${upperWall.id}`))
    })

    expect(screen.getByLabelText('Thickness')).toBeInTheDocument()
  })

  it('shows no section for two selected walls', () => {
    const first = createWall({ x: 0, y: 0 }, { x: 4000, y: 0 })
    const second = createWall({ x: 0, y: 1000 }, { x: 4000, y: 1000 })
    const { selection } = renderInspector({ walls: [first, second] })
    act(() => {
      selection.setSelection(
        [first, second].map((wall) => elementRefOf(`${WALL_NODE_PREFIX}${wall.id}`)),
      )
    })

    expect(screen.queryByLabelText('Thickness')).toBeNull()
    expect(screen.queryByText('Finish')).toBeNull()
  })

  it('shows no section for a selected key whose element is not in the document', () => {
    const wall = createWall({ x: 0, y: 0 }, { x: 4000, y: 0 })
    const { selection } = renderInspector({ walls: [wall] })
    act(() => {
      selection.select(elementRefOf(`${WALL_NODE_PREFIX}not-${wall.id}`))
    })

    expect(screen.queryByLabelText('Thickness')).toBeNull()
    expect(screen.queryByText('Finish')).toBeNull()
  })
})
