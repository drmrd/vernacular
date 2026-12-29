import { describe, expect, it } from 'vitest'
import { finishRegionRef, roomSurfaceRef, type RoomSceneNode, type SurfaceRef } from '../../core'
import { roomScope, storedRegion } from '../../core/commands/testing/finish-region-fixture'
import { sceneNode } from '../../core/scene/scene-node-test-support'
import {
  isSurfaceOfSelection,
  isSurfaceOfStory,
  paintTargetForSelection,
  targetKindForRoom,
} from './entity-surface'
import { sceneOfRooms } from './entity-surface-test-support'

function roomOn(floorId: string, id: string, recordId?: string): RoomSceneNode {
  return sceneNode<RoomSceneNode>({
    id,
    kind: 'room',
    floorId,
    polygon: [],
    clearPolygon: [],
    area: 0,
    ...(recordId === undefined ? {} : { recordId }),
  })
}

const roomA = roomOn('g', 'room:faces:a')
const roomB = roomOn('g', 'room:record:b', 'b')
const roomU = roomOn('u', 'room:faces:u')
const rooms = [roomA, roomB, roomU]
const scene = sceneOfRooms(rooms)
const SELECTED_B = new Set([roomB.id])

const floorOfG: SurfaceRef = { kind: 'floor', floorId: 'g' }
const ceilingOfG: SurfaceRef = { kind: 'ceiling', floorId: 'g' }
const floorOfU: SurfaceRef = { kind: 'floor', floorId: 'u' }
const ceilingOfU: SurfaceRef = { kind: 'ceiling', floorId: 'u' }
const goneRoom = { id: 'room:faces:gone', floorId: 'g' }
const courtyard: RoomSceneNode = { ...roomOn('g', 'room:record:c', 'c'), openToSky: true }
const sceneWithCourtyard = sceneOfRooms([...rooms, courtyard])
const SELECTED_COURTYARD = new Set([courtyard.id])
const wallsOfG: SurfaceRef = { kind: 'story-walls', floorId: 'g' }
const wallsOfU: SurfaceRef = { kind: 'story-walls', floorId: 'u' }
const WALLS_OF_G: [string, SurfaceRef][] = [
  ['the walls of its story', wallsOfG],
  ['the walls of another room of its story', roomSurfaceRef('room-walls', roomA)],
]

describe('the paint target when a room is selected', () => {
  it.each<[string, SurfaceRef | null]>([
    ['no surface', null],
    ['a wall face', { kind: 'wall-face', wallId: 'w1', side: 'left' }],
    ['the floor of its story', floorOfG],
    ['the floor of another room', roomSurfaceRef('room-floor', roomA)],
    ['the floor of a room that is gone', roomSurfaceRef('room-floor', goneRoom)],
    ['the ceiling of another story', ceilingOfU],
    ['the ceiling of a room on another story', roomSurfaceRef('room-ceiling', roomU)],
  ])("is the room's own floor when the active surface is %s", (_, active) => {
    const change = paintTargetForSelection(SELECTED_B, active, scene)

    expect(change).toEqual({ kind: 'select', surface: roomSurfaceRef('room-floor', roomB) })
  })

  it.each<[string, SurfaceRef]>([
    ['the ceiling of its story', ceilingOfG],
    ['the ceiling of another room of its story', roomSurfaceRef('room-ceiling', roomA)],
    ['the ceiling of a room of its story that is gone', roomSurfaceRef('room-ceiling', goneRoom)],
  ])("is the room's own ceiling when the active surface is %s", (_, active) => {
    const change = paintTargetForSelection(SELECTED_B, active, scene)

    expect(change).toEqual({ kind: 'select', surface: roomSurfaceRef('room-ceiling', roomB) })
  })

  it('is the ceiling of a room open to the sky when the ceiling of its story is active', () => {
    const change = paintTargetForSelection(SELECTED_COURTYARD, ceilingOfG, sceneWithCourtyard)

    const ceiling = roomSurfaceRef('room-ceiling', courtyard)
    expect(change).toEqual({ kind: 'select', surface: ceiling })
    expect(targetKindForRoom(ceilingOfG, courtyard)).toBe('room-ceiling')
  })

  it.each(['room-floor', 'room-ceiling'] as const)(
    'stays on the %s of the selected room when that is the active surface',
    (kind) => {
      const change = paintTargetForSelection(SELECTED_B, roomSurfaceRef(kind, roomB), scene)

      expect(change).toEqual({ kind: 'keep' })
    },
  )
})

describe('the surfaces of a selected room', () => {
  const graph = { walls: [], rooms }

  it.each<[string, SurfaceRef]>([
    ['its own floor', roomSurfaceRef('room-floor', roomB)],
    ['its own ceiling', roomSurfaceRef('room-ceiling', roomB)],
    ['the floor of its story', floorOfG],
    ['the ceiling of its story', ceilingOfG],
  ])('include %s', (_, surface) => {
    expect(isSurfaceOfSelection(surface, SELECTED_B, graph)).toBe(true)
  })

  it.each<[string, SurfaceRef]>([
    ['the floor of another room of its story', roomSurfaceRef('room-floor', roomA)],
    ['the floor of a room on another story', roomSurfaceRef('room-floor', roomU)],
    ['the floor of another story', floorOfU],
    ['the ceiling of another story', ceilingOfU],
  ])('leave out %s', (_, surface) => {
    expect(isSurfaceOfSelection(surface, SELECTED_B, graph)).toBe(false)
  })
})

describe('the walls as the paint target of a selected room', () => {
  it.each(WALLS_OF_G)("are the room's own when the active surface is %s", (_, active) => {
    const change = paintTargetForSelection(SELECTED_B, active, scene)

    expect(change).toEqual({ kind: 'select', surface: roomSurfaceRef('room-walls', roomB) })
    expect(targetKindForRoom(active, roomB)).toBe('room-walls')
  })

  it.each<[string, SurfaceRef]>([
    ['the walls of another story', wallsOfU],
    ['the walls of a room on another story', roomSurfaceRef('room-walls', roomU)],
  ])("give way to the room's floor when the active surface is %s", (_, active) => {
    const change = paintTargetForSelection(SELECTED_B, active, scene)

    expect(change).toEqual({ kind: 'select', surface: roomSurfaceRef('room-floor', roomB) })
  })

  it.each<[string, SurfaceRef]>([
    ...WALLS_OF_G,
    ['its own walls', roomSurfaceRef('room-walls', courtyard)],
  ])('give way to the floor of a room open to the sky, with %s active', (_, active) => {
    const change = paintTargetForSelection(SELECTED_COURTYARD, active, sceneWithCourtyard)

    expect(change).toEqual({ kind: 'select', surface: roomSurfaceRef('room-floor', courtyard) })
    expect(targetKindForRoom(active, courtyard)).toBe('room-floor')
  })
})

describe('the walls among the surfaces of a selected room', () => {
  const graph = { walls: [], rooms: [...rooms, courtyard] }

  it('counts the walls of a story among the surfaces of that story alone', () => {
    expect(isSurfaceOfStory(wallsOfG, 'g')).toBe(true)
    expect(isSurfaceOfStory(wallsOfU, 'g')).toBe(false)
  })

  it.each<[string, SurfaceRef]>([
    ['its own walls', roomSurfaceRef('room-walls', roomB)],
    ['the walls of its story', wallsOfG],
  ])('include %s', (_, surface) => {
    expect(isSurfaceOfSelection(surface, SELECTED_B, graph)).toBe(true)
  })

  it('leave out the walls of another room of its story', () => {
    const walls = roomSurfaceRef('room-walls', roomA)

    expect(isSurfaceOfSelection(walls, SELECTED_B, graph)).toBe(false)
  })

  it.each<[string, SurfaceRef]>([
    ['its own walls', roomSurfaceRef('room-walls', courtyard)],
    ['the walls of its story', wallsOfG],
  ])('leave out %s for a room open to the sky', (_, surface) => {
    expect(isSurfaceOfSelection(surface, SELECTED_COURTYARD, graph)).toBe(false)
  })
})

describe('an area of a room as the paint target', () => {
  const roomD = roomOn('g', 'room:record:d', 'd')
  const areaOfB = storedRegion('dado-b', roomScope('b'))
  const finishRegions = [areaOfB, storedRegion('dado-d', roomScope('d'))]
  const areaScene = { ...sceneOfRooms([...rooms, roomD]), finishRegions }
  const graph = { walls: [], rooms: [...rooms, roomD], finishRegions }

  it('stays active while its room is selected', () => {
    const change = paintTargetForSelection(SELECTED_B, finishRegionRef(areaOfB), areaScene)

    expect(change).toEqual({ kind: 'keep' })
  })

  it('gives way to the walls of another room that is selected', () => {
    const selected = new Set([roomD.id])

    const change = paintTargetForSelection(selected, finishRegionRef(areaOfB), areaScene)

    expect(change).toEqual({ kind: 'select', surface: roomSurfaceRef('room-walls', roomD) })
  })

  it('counts among the surfaces of its selected room', () => {
    expect(isSurfaceOfSelection(finishRegionRef(areaOfB), SELECTED_B, graph)).toBe(true)
  })

  it('gives way to the floor of a selected room that is open to the sky', () => {
    const area = storedRegion('dado-c', roomScope('c'))
    const skyScene = { ...sceneWithCourtyard, finishRegions: [area] }

    const change = paintTargetForSelection(SELECTED_COURTYARD, finishRegionRef(area), skyScene)

    expect(change).toEqual({ kind: 'select', surface: roomSurfaceRef('room-floor', courtyard) })
  })

  it('is not among the surfaces of a selected room that is open to the sky', () => {
    const area = storedRegion('dado-c', roomScope('c'))
    const skyGraph = { walls: [], rooms: [courtyard], finishRegions: [area] }

    const owned = isSurfaceOfSelection(finishRegionRef(area), SELECTED_COURTYARD, skyGraph)

    expect(owned).toBe(false)
  })

  it.each<[string, SurfaceRef]>([
    ['an area of another room', finishRegionRef(storedRegion('dado-d', roomScope('d')))],
    ['an area the project does not hold', finishRegionRef(storedRegion('gone', roomScope('b')))],
  ])('leaves %s out of the surfaces of a selected room', (_, surface) => {
    expect(isSurfaceOfSelection(surface, SELECTED_B, graph)).toBe(false)
  })
})
