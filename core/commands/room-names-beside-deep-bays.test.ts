import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, houseWall } from '../bay/bay-house-test-support'
import { sampleBoxBay } from '../bay/bay-test-support'
import type { Project } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import { removeElements } from './handlers/element-commands'
import { roomTarget, setRoomName } from './handlers/room-commands'
import { dispatcherFor } from './testing/room-record-fixtures'

const HOUSE_WIDTH_MM = 8000

/** A house 8000 wide and `depth` deep with a box bay out of the south wall and one into the room. */
function houseWithTwoBays(depth: number, outsideDepth: number): Project {
  const south = { x: 0, y: 0 }
  const southEast = { x: HOUSE_WIDTH_MM, y: 0 }
  const northEast = { x: HOUSE_WIDTH_MM, y: depth }
  const northWest = { x: 0, y: depth }
  // The bay out of the south wall stands from 1300 to 3700.
  const outside = sampleBoxBay({
    id: 'outside',
    side: 'negative',
    position: 2500,
    width: 2400,
    depth: outsideDepth,
  })
  // The bay into the room from the north wall covers the middle of the room, 3100 to 4900 by 1200.
  const inside = sampleBoxBay({
    id: 'inside',
    hostWallId: 'north',
    side: 'positive',
    position: 4000,
    width: 1800,
    depth: 1200,
  })
  const walls = [
    houseWall('south', south, southEast),
    houseWall('east', southEast, northEast),
    houseWall('north', northEast, northWest),
    houseWall('west', northWest, south),
  ]
  return houseProject(houseFloor([outside, inside], { walls }))
}

function onlyRoomOf(project: Project) {
  const [floor] = project.floors
  if (floor === undefined) throw new Error('expected a floor')
  const { rooms } = deriveFloorPlanGeometry(floor, { records: project.roomRecords })
  const [room] = rooms
  if (rooms.length !== 1 || room === undefined) throw new Error('expected one room')
  return room
}

describe('naming a room with a deep bay out of its wall and a bay into its middle', () => {
  it.each([
    { label: 'as deep as the room', roomDepth: 1800, bayDepth: 1800 },
    { label: 'deeper than the room', roomDepth: 1800, bayDepth: 2200 },
    { label: 'deeper than a room of 2400', roomDepth: 2400, bayDepth: 3000 },
  ])('keeps the name when the bay out of the wall, $label, is removed', (kase) => {
    const project = houseWithTwoBays(kase.roomDepth, kase.bayDepth)
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(setRoomName(roomTarget(onlyRoomOf(project)), 'Parlor'))

    dispatcher.dispatch(removeElements([{ kind: 'bay', id: 'outside' }]))

    const room = onlyRoomOf(project)
    const record = project.roomRecords?.find(({ id }) => id === room.recordId)
    expect(record?.name).toBe('Parlor')
  })
})
