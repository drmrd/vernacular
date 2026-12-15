import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createFloor, createWall, deriveFloorPlanGeometry } from '../../core'
import { renderInspector } from './inspector-test-support'
import { elementRefOf } from '../../core/elements/element-ref-test-support'

afterEach(cleanup)

const ROOM_WIDTH_MM = 4000
const ROOM_DEPTH_MM = 3000

function closedRoomWalls() {
  return [
    createWall({ x: 0, y: 0 }, { x: ROOM_WIDTH_MM, y: 0 }),
    createWall({ x: ROOM_WIDTH_MM, y: 0 }, { x: ROOM_WIDTH_MM, y: ROOM_DEPTH_MM }),
    createWall({ x: ROOM_WIDTH_MM, y: ROOM_DEPTH_MM }, { x: 0, y: ROOM_DEPTH_MM }),
    createWall({ x: 0, y: ROOM_DEPTH_MM }, { x: 0, y: 0 }),
  ]
}

describe('Inspector naming of a room that has no record yet', () => {
  it('keeps the room selected and titled with its new name', async () => {
    const user = userEvent.setup()
    const walls = closedRoomWalls()
    const [room] = deriveFloorPlanGeometry(createFloor('G', { id: 'g', walls })).rooms
    if (room === undefined) throw new Error('expected the closed wall loop to derive one room')
    const { selection, session } = renderInspector({ walls })
    act(() => {
      selection.select(elementRefOf(room.id))
    })

    await user.type(screen.getByLabelText('Name'), 'Kitchen{Enter}')

    expect(screen.getByRole('heading', { level: 3, name: 'Room Kitchen' })).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('Kitchen')
    expect(selection.getSelectedElements()).toHaveLength(1)
    expect(session.getProject().roomRecords?.map((record) => record.name)).toEqual(['Kitchen'])
  })
})
