import { describe, expect, it } from 'vitest'
import {
  colorFromHex,
  deriveSceneGraph,
  pointInPolygon,
  roomSurfaceRef,
  setRoomPurpose,
  solidTreatment,
  surfaceKey,
  type Point,
  type Project,
  type SceneGraph,
  type SurfaceRef,
  type Wall,
} from '../../core'
import {
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
} from '../../core/bay/bay-house-test-support'
import {
  LEFT_POINT,
  RIGHT_POINT,
  roomNodeAt,
  twoRoomProject,
} from '../../core/commands/testing/room-finish-fixtures'
import { PARLOR_RECORD_ID } from '../../core/commands/testing/room-record-fixtures'
import { createEditorSession } from '../../session/testing'
import { isSurfaceOfSelection, paintTargetForSelection } from './entity-surface'

// The partition stands from the south wall to the north one. Its left side faces the west room.
const PARTITION = houseWall('partition', { x: 6000, y: 0 }, { x: 6000, y: 6000 })
const REVERSED = houseWall('partition', { x: 6000, y: 6000 }, { x: 6000, y: 0 })
// This wall divides the west room, so the left side of the partition faces two rooms.
const CROSS = houseWall('cross', { x: 0, y: 2000 }, { x: 6000, y: 2000 })

function storyGraph(walls: readonly Wall[] = [PARTITION]): SceneGraph {
  return deriveSceneGraph(houseProject(houseFloor([], { walls: [...houseWalls(), ...walls] })))
}

const story = storyGraph()

function wallsOfRoomAt(graph: SceneGraph, at: Point): SurfaceRef {
  const room = graph.rooms.find((node) => pointInPolygon(at, node.clearPolygon))
  if (room === undefined) throw new Error(`expected a room at ${at.x}, ${at.y}`)
  return roomSurfaceRef('room-walls', room)
}

const WEST_WALLS = wallsOfRoomAt(story, { x: 3000, y: 3000 })
const EAST_WALLS = wallsOfRoomAt(story, { x: 7000, y: 3000 })

const WHOLE_LEFT: SurfaceRef = { kind: 'wall-face', wallId: 'partition', side: 'left' }
const WHOLE_RIGHT: SurfaceRef = { kind: 'wall-face', wallId: 'partition', side: 'right' }
const STORY: SurfaceRef = { kind: 'story-exterior', floorId: 'ground' }

const paintOn = (surface: SurfaceRef): Project['paint'] => ({
  [surfaceKey(surface)]: solidTreatment(colorFromHex('#8a3b2e'), 'matte'),
})

interface Choice {
  readonly active?: SurfaceRef | null
  readonly graph?: SceneGraph
  readonly paint?: Project['paint']
}

function targetOf(entityId: string, { active = null, graph = story, paint }: Choice = {}) {
  return paintTargetForSelection(new Set([entityId]), active, { graph, paint })
}

const select = (surface: SurfaceRef) => ({ kind: 'select', surface })

describe('the walls of a room as the target while a wall is selected', () => {
  it.each([
    { wall: 'partition', room: 'west', active: WEST_WALLS },
    { wall: 'partition', room: 'east', active: EAST_WALLS },
    { wall: 'south', room: 'east', active: EAST_WALLS },
  ])('stays when the $wall wall has a stretch toward the $room room', ({ wall, active }) => {
    expect(targetOf(`wall:${wall}`, { active })).toEqual({ kind: 'keep' })
  })

  it('gives way when the selected wall faces another room', () => {
    expect(targetOf('wall:east', { active: WEST_WALLS })).toEqual(select(STORY))
  })
})

const owns = (wallId: string, surface: SurfaceRef, graph: SceneGraph = story) =>
  isSurfaceOfSelection(surface, new Set([`wall:${wallId}`]), graph)

describe('the surfaces of rooms that a selected wall owns', () => {
  it('are the walls of each room that it faces', () => {
    expect([owns('partition', WEST_WALLS), owns('partition', EAST_WALLS)]).toEqual([true, true])
    expect([owns('east', EAST_WALLS), owns('east', WEST_WALLS)]).toEqual([true, false])
  })

  it('leave out a room that is open to the sky', () => {
    const session = createEditorSession(twoRoomProject())
    const roomId = roomNodeAt(twoRoomProject(), LEFT_POINT).id
    session.dispatch(setRoomPurpose({ roomId, recordId: PARLOR_RECORD_ID }, 'courtyard'))
    const graph = session.getSceneGraph()

    const open = owns('g-south', wallsOfRoomAt(graph, LEFT_POINT), graph)
    const roofed = owns('g-south', wallsOfRoomAt(graph, RIGHT_POINT), graph)

    expect([open, roofed]).toEqual([false, true])
  })

  it('leave out the walls of the story', () => {
    expect(owns('partition', { kind: 'story-walls', floorId: 'ground' })).toBe(false)
  })
})

describe('the paint target of a selected wall that stands in rooms', () => {
  it.each([
    ['nothing is painted', {}],
    ['only its right side has an entry', { paint: paintOn(WHOLE_RIGHT) }],
    ['its story is active', { active: STORY, paint: paintOn(STORY) }],
  ])('is the walls of the room on its left when %s', (_, choice) => {
    expect(targetOf('wall:partition', choice)).toEqual(select(WEST_WALLS))
  })

  it('takes the room on the left of the wall as it is drawn', () => {
    const graph = storyGraph([REVERSED])

    const target = targetOf('wall:partition', { graph })

    expect(target).toEqual(select(wallsOfRoomAt(graph, { x: 7000, y: 3000 })))
  })

  it('takes the room of the first stretch of a side that faces two', () => {
    const graph = storyGraph([PARTITION, CROSS])

    const target = targetOf('wall:partition', { graph })

    expect(target).toEqual(select(wallsOfRoomAt(graph, { x: 3000, y: 1000 })))
  })

  it('is its whole left side when that side has an entry', () => {
    const target = targetOf('wall:partition', { paint: paintOn(WHOLE_LEFT) })

    expect(target).toEqual(select(WHOLE_LEFT))
  })
})
