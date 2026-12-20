import { describe, expect, it } from 'vitest'
import {
  createPlanGeometryDeriver,
  createSceneGraphDeriver,
  deriveFloorPlanGeometry,
  deriveSceneGraph,
} from '../index'
import type { FloorPlanGeometry, SceneGraph } from '../index'
import type { Floor, Project, RoomRecord } from '../model/types'
import { twoStoreyProject } from './scene-graph-parity-fixtures'

const GROUND_FLOOR_ID = 'g'
const OTHER_FLOOR_ID = 'b'

function groundFloor(project: Project): Floor {
  const ground = project.floors.find((floor) => floor.id === GROUND_FLOOR_ID)
  if (ground === undefined) throw new Error('expected a ground floor')
  return ground
}

function recordOfGroundRoom(project: Project, id: string): RoomRecord {
  const [room] = deriveFloorPlanGeometry(groundFloor(project)).rooms
  return { id, floorId: GROUND_FLOOR_ID, boundary: room!.faces }
}

function strayRecordOfGround(): RoomRecord {
  return {
    id: 'stray',
    floorId: GROUND_FLOOR_ID,
    boundary: [{ wallId: 'removed-wall', side: 'positive' }],
  }
}

function groundGeometry(graph: SceneGraph): FloorPlanGeometry {
  const geometry = graph.planGeometry?.find((candidate) => candidate.floorId === GROUND_FLOOR_ID)
  if (geometry === undefined) throw new Error('expected a plan geometry for the ground floor')
  return geometry
}

describe('the memoized plan geometry deriver with two floors that share one walls array', () => {
  it('binds the record to the room of its own floor only', () => {
    const project = twoStoreyProject()
    const ground = groundFloor(project)
    const other: Floor = { ...ground, id: OTHER_FLOOR_ID }
    const records = [recordOfGroundRoom(project, 'r1')]
    const derive = createPlanGeometryDeriver()

    const ofGround = derive(ground, records)
    const ofOther = derive(other, records)

    expect(ofGround.rooms.map((room) => room.recordId)).toEqual(['r1'])
    expect(ofOther.rooms).not.toHaveLength(0)
    ofOther.rooms.forEach((room) => expect(room).not.toHaveProperty('recordId'))
    expect(ofOther.rooms.map((room) => room.id)).not.toContain(ofGround.rooms[0]!.id)
  })
})

describe('a record of the floor that binds no room in the memoized scene graph deriver', () => {
  it('lists the record as unbound on the first and the repeated derivation, as the pure path does', () => {
    const base = twoStoreyProject()
    const project: Project = { ...base, roomRecords: [strayRecordOfGround()] }
    const { derive } = createSceneGraphDeriver()

    const pure = groundGeometry(deriveSceneGraph(project))
    const first = groundGeometry(derive(project))
    const again = groundGeometry(derive({ ...project, meta: { ...project.meta, name: 'Renamed' } }))

    expect(pure.setAside.unboundRecordIds).toEqual(['stray'])
    expect(first.setAside.unboundRecordIds).toEqual(['stray'])
    expect(again.setAside.unboundRecordIds).toEqual(['stray'])
    expect(first).toStrictEqual(pure)
  })
})

describe('removing the record in the memoized scene graph deriver', () => {
  it.each([
    ['dropped from the document', false],
    ['emptied', true],
  ])('gives the room its faces id again when the records are %s', (_label, keepEmptyList) => {
    const base = twoStoreyProject()
    const bound: Project = { ...base, roomRecords: [recordOfGroundRoom(base, 'r1')] }
    const removed: Project = keepEmptyList ? { ...base, roomRecords: [] } : base
    const { derive } = createSceneGraphDeriver()
    expect(derive(bound).rooms.map((room) => room.id)).toContain('room:record:r1')

    const graph = derive(removed)

    expect(graph.rooms.map((room) => room.id)).not.toContain('room:record:r1')
    expect(graph.rooms).toStrictEqual(deriveSceneGraph(removed).rooms)
  })
})
