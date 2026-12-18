import { describe, expect, it } from 'vitest'
import { createFloor, createWall } from '../model/factories'
import type { Floor, Point, RoomRecord, Wall } from '../model/types'
import { deriveRoomNodesForFloor } from './scene-graph'

const WALL_THICKNESS_MM = 200
const OUTER_SIZE_MM = 12000
const COURT_LOW_MM = 4000
const COURT_HIGH_MM = 8000
const COURT_RECORD_ID = 'court-record'

function wallsOf(prefix: string, low: number, high: number): Wall[] {
  const corners: Point[] = [
    { x: low, y: low },
    { x: high, y: low },
    { x: high, y: high },
    { x: low, y: high },
  ]
  return corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length]!, {
      id: `${prefix}-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
}

function courtyardFloor(): Floor {
  return createFloor('Ground', {
    id: 'g',
    walls: [
      ...wallsOf('outer', 0, OUTER_SIZE_MM),
      ...wallsOf('court', COURT_LOW_MM, COURT_HIGH_MM),
    ],
  })
}

function courtRecord(purpose: string): RoomRecord {
  return {
    id: COURT_RECORD_ID,
    floorId: 'g',
    boundary: [0, 1, 2, 3].map((index) => ({ wallId: `court-${index}` })),
    purpose,
  }
}

describe('deriveRoomNodesForFloor open to the sky', () => {
  it.each([
    ['Courtyard', 'courtyard'],
    ['Light Well', 'light-well'],
  ])(
    'marks a room bound to a %s record open to the sky and leaves the surrounding room unmarked',
    (_label, purpose) => {
      const floor = courtyardFloor()

      const nodes = deriveRoomNodesForFloor(floor, [courtRecord(purpose)])

      const court = nodes.find((node) => node.recordId === COURT_RECORD_ID)
      const others = nodes.filter((node) => node.recordId !== COURT_RECORD_ID)
      expect(court).toBeDefined()
      expect(others.length).toBeGreaterThan(0)
      expect(court!.openToSky).toBe(true)
      for (const node of others) expect(node.openToSky).not.toBe(true)
    },
  )

  it('leaves openToSky absent on a room bound to an ordinary purpose', () => {
    const floor = courtyardFloor()

    const nodes = deriveRoomNodesForFloor(floor, [courtRecord('living-room')])

    const court = nodes.find((node) => node.recordId === COURT_RECORD_ID)
    expect(court).toBeDefined()
    expect(court!.openToSky).toBeUndefined()
  })
})
