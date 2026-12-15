import { describe, expect, it } from 'vitest'
import { createEmptyProject, createFloor, createWall } from '../model/factories'
import type { Floor, Project } from '../model/types'
import { deriveRooms, roomKey } from '../topology/rooms'
import { legacyRoomKeyOf } from './legacy-room-key'
import { deriveSceneGraph } from './scene-graph'
import { emptySceneGraph } from './scene-graph-test-fixtures'

function squareFloor(id: string, side: number, elevation: number): Floor {
  const corners = [
    { x: 0, y: 0 },
    { x: side, y: 0 },
    { x: side, y: side },
    { x: 0, y: side },
  ]
  const walls = corners.map((start, index) =>
    createWall(start, corners[(index + 1) % corners.length]!, { id: `${id}-wall-${index}` }),
  )
  return createFloor(id, { id, elevation, walls })
}

function twoFloorProject(): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  project.floors = [squareFloor('ground', 4000, 0), squareFloor('upper', 5000, 3000)]
  return project
}

describe('legacyRoomKeyOf', () => {
  it('returns the wall-id key of the room on the room node own floor', () => {
    const project = twoFloorProject()
    const graph = deriveSceneGraph(project)
    const upperNode = graph.rooms.find((room) => room.floorId === 'upper')!
    const upperRoom = deriveRooms(project.floors[1]!.walls)[0]!
    const groundRoom = deriveRooms(project.floors[0]!.walls)[0]!

    expect(legacyRoomKeyOf(graph, upperNode)).toBe(roomKey(upperRoom))
    expect(legacyRoomKeyOf(graph, upperNode)).not.toBe(roomKey(groundRoom))
  })

  it('returns undefined when the graph carries no plan geometry', () => {
    const graph = deriveSceneGraph(twoFloorProject())
    const node = graph.rooms[0]!

    const withoutPlanGeometry = emptySceneGraph()
    delete withoutPlanGeometry.planGeometry

    expect(legacyRoomKeyOf(withoutPlanGeometry, node)).toBeUndefined()
  })

  it('returns undefined for a room node that no plan geometry holds', () => {
    const graph = deriveSceneGraph(twoFloorProject())
    const stranger = { ...graph.rooms[0]!, id: 'room:not-in-any-plan' }

    expect(legacyRoomKeyOf(graph, stranger)).toBeUndefined()
  })
})
