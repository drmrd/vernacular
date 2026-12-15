import { describe, expect, it } from 'vitest'
import {
  createSceneGraphDeriver,
  deriveFloorPlanGeometry,
  deriveSceneGraph,
  wallNetworkBuildCount,
} from '../index'
import type { FloorPlanGeometry, SceneGraph } from '../index'
import type { Project, RoomRecord } from '../model/types'
import { twoStoreyProject, withGround } from './scene-graph-parity-fixtures'

const GROUND_FLOOR_ID = 'g'
const NO_BUILDS = 0
const WIDER_DOOR_MM = 900

function recordOfGroundRoom(project: Project, id: string): RoomRecord {
  const [room] = deriveFloorPlanGeometry(project.floors[0]!).rooms
  return { id, floorId: GROUND_FLOOR_ID, boundary: room!.faces }
}

function withRecords(project: Project, ...records: RoomRecord[]): Project {
  return { ...project, roomRecords: records }
}

function groundRooms(graph: SceneGraph): FloorPlanGeometry['rooms'] {
  const geometry = graph.planGeometry?.find((candidate) => candidate.floorId === GROUND_FLOOR_ID)
  if (geometry === undefined) throw new Error('expected a plan geometry for the ground floor')
  return geometry.rooms
}

function boundProject(recordId = 'r1'): Project {
  const project = twoStoreyProject()
  return withRecords(project, recordOfGroundRoom(project, recordId))
}

describe('room ids from the document records in the pure scene graph', () => {
  it('gives the room that a record binds the id and record id of that record', () => {
    const graph = deriveSceneGraph(boundProject())

    const nodes = graph.rooms.filter((room) => room.floorId === GROUND_FLOOR_ID)

    expect(nodes.map((room) => room.id)).toEqual(['room:record:r1'])
    expect(groundRooms(graph)[0]?.recordId).toBe('r1')
  })
})

describe('room ids from the document records in the memoized scene graph deriver', () => {
  it('gives the same room nodes as the pure scene graph', () => {
    const project = boundProject()

    const memoized = createSceneGraphDeriver()(project).rooms

    expect(memoized.map((room) => room.id)).toContain('room:record:r1')
    expect(memoized).toStrictEqual(deriveSceneGraph(project).rooms)
  })

  it('returns the same room nodes when the same project is derived twice', () => {
    const project = boundProject()
    const derive = createSceneGraphDeriver()

    const first = derive(project)
    const second = derive(project)

    expect(first.rooms.map((room) => room.id)).toContain('room:record:r1')
    expect(second.rooms).toHaveLength(first.rooms.length)
    second.rooms.forEach((room, index) => expect(room).toBe(first.rooms[index]))
  })

  it('gives the id of a new record list without building a wall network again', () => {
    const project = boundProject('r1')
    const derive = createSceneGraphDeriver()
    derive(project)
    const rebound = withRecords(project, recordOfGroundRoom(project, 'r2'))
    const buildsBefore = wallNetworkBuildCount()

    const graph = derive(rebound)

    expect(graph.rooms.map((room) => room.id)).toContain('room:record:r2')
    expect(wallNetworkBuildCount() - buildsBefore).toBe(NO_BUILDS)
  })

  it('keeps the rooms and room nodes of a floor with a record when an opening is edited', () => {
    const project = boundProject()
    const derive = createSceneGraphDeriver()
    const before = derive(project)
    const widened = withGround(project, (ground) => ({
      ...ground,
      openings: ground.openings.map((opening) => ({ ...opening, width: WIDER_DOOR_MM })),
    }))

    const after = derive(widened)

    expect(before.rooms.map((room) => room.id)).toContain('room:record:r1')
    expect(groundRooms(after)).toBe(groundRooms(before))
    expect(after.rooms).toHaveLength(before.rooms.length)
    after.rooms.forEach((room, index) => expect(room).toBe(before.rooms[index]))
  })
})
