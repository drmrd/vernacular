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
// This wall stands free in the west room, so both of its sides face that room.
const STUB = houseWall('stub', { x: 2000, y: 2000 }, { x: 2000, y: 4000 })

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
  readonly selectedBefore?: string | undefined
}

function targetOf(entityId: string, { active = null, graph = story, ...rest }: Choice = {}) {
  const scene = { graph, paint: rest.paint, selectedBefore: rest.selectedBefore }
  return paintTargetForSelection(new Set([entityId]), active, scene)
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

  it('stays on a newly selected wall when the record of the room is newer than the surface', () => {
    const graph = withRecordOfLeftRoom('parlor')
    const room = graph.rooms.find((node) => node.recordId === PARLOR_RECORD_ID)
    if (room === undefined) throw new Error('expected a room with a record')
    const active = roomSurfaceRef('room-walls', { id: room.id, floorId: room.floorId })

    const fallback = targetOf('wall:g-south', { graph })
    const target = targetOf('wall:g-south', { active, graph })

    const outside = select({ kind: 'story-exterior', floorId: 'g' })
    expect([fallback, target]).toEqual([outside, { kind: 'keep' }])
  })
})

/** The two room project after its left room has taken a record with this purpose. */
function withRecordOfLeftRoom(purpose: 'courtyard' | 'parlor'): SceneGraph {
  const session = createEditorSession(twoRoomProject())
  const roomId = roomNodeAt(twoRoomProject(), LEFT_POINT).id
  session.dispatch(setRoomPurpose({ roomId, recordId: PARLOR_RECORD_ID }, purpose))
  return session.getSceneGraph()
}

const owns = (wallId: string, surface: SurfaceRef, graph: SceneGraph = story) =>
  isSurfaceOfSelection(surface, new Set([`wall:${wallId}`]), graph)

describe('the surfaces of rooms that a selected wall owns', () => {
  it('are the walls of each room that it faces', () => {
    expect([owns('partition', WEST_WALLS), owns('partition', EAST_WALLS)]).toEqual([true, true])
    expect([owns('east', EAST_WALLS), owns('east', WEST_WALLS)]).toEqual([true, false])
  })

  it('leave out a room that is open to the sky', () => {
    const graph = withRecordOfLeftRoom('courtyard')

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

const sideOf = (wallId: string, side: 'left' | 'right'): SurfaceRef => ({
  kind: 'wall-face',
  wallId,
  side,
})

describe('a newly selected wall with a finish of its own, while the walls of a room are active', () => {
  it.each([
    { before: 'nothing', selectedBefore: undefined },
    { before: 'another wall', selectedBefore: 'wall:south' },
  ])('starts on its finished side when $before was selected before', ({ selectedBefore }) => {
    const paint = paintOn(WHOLE_LEFT)

    const target = targetOf('wall:partition', { active: WEST_WALLS, paint, selectedBefore })

    expect(target).toEqual(select(WHOLE_LEFT))
  })

  it.each([
    { wall: 'partition', side: 'right' as const },
    { wall: 'east', side: 'left' as const },
  ])(
    'starts on the finished $side side of $wall toward that room after another wall',
    ({ wall, side }) => {
      const finished = sideOf(wall, side)
      const choice = { active: EAST_WALLS, paint: paintOn(finished), selectedBefore: 'wall:north' }

      expect(targetOf(`wall:${wall}`, choice)).toEqual(select(finished))
    },
  )

  it('starts on its side toward that room when both of its sides have an entry', () => {
    const graph = storyGraph([PARTITION, CROSS])
    const paint = { ...paintOn(sideOf('cross', 'left')), ...paintOn(sideOf('cross', 'right')) }
    const active = wallsOfRoomAt(graph, { x: 3000, y: 1000 })

    const target = targetOf('wall:cross', {
      active,
      graph,
      paint,
      selectedBefore: 'wall:partition',
    })

    expect(target).toEqual(select(sideOf('cross', 'right')))
  })

  it('starts on its left side when both sides face that room and have an entry', () => {
    const graph = storyGraph([PARTITION, STUB])
    const paint = { ...paintOn(sideOf('stub', 'left')), ...paintOn(sideOf('stub', 'right')) }
    const active = wallsOfRoomAt(graph, { x: 3000, y: 3000 })

    const target = targetOf('wall:stub', {
      active,
      graph,
      paint,
      selectedBefore: 'wall:partition',
    })

    expect(target).toEqual(select(sideOf('stub', 'left')))
  })
})

describe('the walls of a room that a wall with a finish of its own still keeps', () => {
  it('stay while the wall stays selected', () => {
    const paint = paintOn(WHOLE_LEFT)

    const target = targetOf('wall:partition', {
      active: WEST_WALLS,
      paint,
      selectedBefore: 'wall:partition',
    })

    expect(target).toEqual({ kind: 'keep' })
  })

  it('stay for a newly selected wall whose side toward that room has no entry', () => {
    const target = targetOf('wall:partition', { active: WEST_WALLS, paint: paintOn(WHOLE_RIGHT) })

    expect(target).toEqual({ kind: 'keep' })
  })

  it('stay when one of the two sides toward the room has no entry', () => {
    const graph = storyGraph([PARTITION, STUB])
    const active = wallsOfRoomAt(graph, { x: 3000, y: 3000 })
    const paint = paintOn(sideOf('stub', 'left'))

    const target = targetOf('wall:stub', { active, graph, paint })

    expect(target).toEqual({ kind: 'keep' })
  })
})
