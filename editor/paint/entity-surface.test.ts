import { describe, it, expect } from 'vitest'
import {
  CHIMNEY_NODE_PREFIX,
  ROOF_NODE_PREFIX,
  WALL_NODE_PREFIX,
  roomSurfaceRef,
  type RoomSceneNode,
  type SurfaceRef,
} from '../../core'
import { isSurfaceOfEntity, paintTargetForSelection, wallFaceForSelection } from './entity-surface'
import { sceneNode } from '../../core/scene/scene-node-test-support'

const wallNodeId = (id: string): string => `${WALL_NODE_PREFIX}${id}`

describe('wallFaceForSelection', () => {
  it('returns the first face of the one selected wall', () => {
    const ref = wallFaceForSelection(new Set([wallNodeId('abc')]))
    expect(ref).toEqual({ kind: 'wall-face', wallId: 'abc', side: 'left' })
  })

  it('returns null when nothing is selected', () => {
    expect(wallFaceForSelection(new Set())).toBeNull()
  })

  it('returns null when several entities are selected', () => {
    expect(wallFaceForSelection(new Set([wallNodeId('a'), wallNodeId('b')]))).toBeNull()
  })

  it('returns null when the one selected entity is not a wall', () => {
    expect(wallFaceForSelection(new Set(['room:xyz']))).toBeNull()
  })
})

describe('isSurfaceOfEntity', () => {
  const left: SurfaceRef = { kind: 'wall-face', wallId: 'w1', side: 'left' }
  const right: SurfaceRef = { kind: 'wall-face', wallId: 'w1', side: 'right' }
  const floor: SurfaceRef = { kind: 'floor', floorId: 'f1' }
  const ceiling: SurfaceRef = { kind: 'ceiling', floorId: 'f1' }

  it('is true for both sides of the wall that the entity names', () => {
    expect(isSurfaceOfEntity(left, wallNodeId('w1'))).toBe(true)
    expect(isSurfaceOfEntity(right, wallNodeId('w1'))).toBe(true)
  })

  it('is false for a face of another wall', () => {
    expect(isSurfaceOfEntity(left, wallNodeId('w2'))).toBe(false)
  })

  it('is false for a floor or ceiling surface with a wall entity', () => {
    expect(isSurfaceOfEntity(floor, wallNodeId('f1'))).toBe(false)
    expect(isSurfaceOfEntity(ceiling, wallNodeId('f1'))).toBe(false)
  })

  it.each(['room:w1', 'opening:w1', 'furniture:w1'])(
    'is false for the non-wall entity %s',
    (entityId) => {
      expect(isSurfaceOfEntity(left, entityId)).toBe(false)
      expect(isSurfaceOfEntity(floor, entityId)).toBe(false)
    },
  )

  it('is false for an entity id that only starts like a wall id', () => {
    expect(isSurfaceOfEntity(left, 'wallpaper:w1')).toBe(false)
  })
})

describe('paintTargetForSelection', () => {
  const room: RoomSceneNode = sceneNode<RoomSceneNode>({
    id: 'room:r1',
    kind: 'room',
    floorId: 'g',
    polygon: [],
    clearPolygon: [],
    area: 0,
  })
  const rooms = [room]
  const leftOfW1: SurfaceRef = { kind: 'wall-face', wallId: 'w1', side: 'left' }
  const rightOfW1: SurfaceRef = { kind: 'wall-face', wallId: 'w1', side: 'right' }
  const leftOfW2: SurfaceRef = { kind: 'wall-face', wallId: 'w2', side: 'left' }
  const floorOfG: SurfaceRef = { kind: 'floor', floorId: 'g' }
  const ceilingOfG: SurfaceRef = { kind: 'ceiling', floorId: 'g' }
  const floorOfUpper: SurfaceRef = { kind: 'floor', floorId: 'upper' }

  it('keeps a face of the one selected wall', () => {
    const change = paintTargetForSelection(new Set([wallNodeId('w1')]), rightOfW1, rooms)
    expect(change).toEqual({ kind: 'keep' })
  })

  it.each([
    ['a face of another wall', leftOfW2],
    ['the floor of a room', floorOfG],
    ['no surface', null],
  ])(
    'selects the left face of the one selected wall when the active surface is %s',
    (_, active) => {
      const change = paintTargetForSelection(new Set([wallNodeId('w1')]), active, rooms)
      expect(change).toEqual({ kind: 'select', surface: leftOfW1 })
    },
  )

  it.each(['room-floor', 'room-ceiling'] as const)(
    'keeps the %s of the one selected room when that surface is active',
    (kind) => {
      const change = paintTargetForSelection(new Set([room.id]), roomSurfaceRef(kind, room), rooms)
      expect(change).toEqual({ kind: 'keep' })
    },
  )

  it.each([
    ['no surface', null],
    ['a wall face', leftOfW1],
    ['the floor of its storey', floorOfG],
    ['the floor of another storey', floorOfUpper],
  ])('selects the floor of the one selected room when the active surface is %s', (_, active) => {
    const change = paintTargetForSelection(new Set([room.id]), active, rooms)
    expect(change).toEqual({ kind: 'select', surface: roomSurfaceRef('room-floor', room) })
  })

  it('selects the ceiling of the one selected room when the ceiling of its storey is active', () => {
    const change = paintTargetForSelection(new Set([room.id]), ceilingOfG, rooms)
    expect(change).toEqual({ kind: 'select', surface: roomSurfaceRef('room-ceiling', room) })
  })

  it('keeps the active surface when the one selected room is not in the scene graph', () => {
    const change = paintTargetForSelection(new Set(['room:missing']), leftOfW1, rooms)
    expect(change).toEqual({ kind: 'keep' })
  })

  it.each(['chair-1', 'opening:o1', 'stair:s1'])(
    'clears the paint target when the one selected entity is %s, which has no paintable face',
    (entityId) => {
      const change = paintTargetForSelection(new Set([entityId]), floorOfG, rooms)
      expect(change).toEqual({ kind: 'clear' })
    },
  )

  it('keeps the active surface when nothing is selected', () => {
    expect(paintTargetForSelection(new Set(), floorOfG, rooms)).toEqual({ kind: 'keep' })
  })

  it('keeps the active surface when several entities are selected', () => {
    const change = paintTargetForSelection(new Set(['chair-1', room.id]), floorOfG, rooms)
    expect(change).toEqual({ kind: 'keep' })
  })
})

describe('paintTargetForSelection with a selected roof', () => {
  const selected = new Set([`${ROOF_NODE_PREFIX}r1`])
  const wholeRoofR1: SurfaceRef = { kind: 'roof-plane', roofId: 'r1' }
  const planeOfR1: SurfaceRef = { kind: 'roof-plane', roofId: 'r1', edgeId: 'e2' }
  const planeOfR2: SurfaceRef = { kind: 'roof-plane', roofId: 'r2', edgeId: 'e2' }
  const wholeRoofR2: SurfaceRef = { kind: 'roof-plane', roofId: 'r2' }
  const upperPlaneOfR1: SurfaceRef = { kind: 'roof-plane', roofId: 'r1', edgeId: 'e2', tier: 1 }
  const deckOfR1: SurfaceRef = { kind: 'roof-deck', roofId: 'r1' }
  const deckOfR2: SurfaceRef = { kind: 'roof-deck', roofId: 'r2' }
  const leftOfW1: SurfaceRef = { kind: 'wall-face', wallId: 'w1', side: 'left' }

  it.each([
    ['one plane of the same roof', planeOfR1],
    ['the whole of the same roof', wholeRoofR1],
    ['an upper plane of the same roof', upperPlaneOfR1],
    ['the deck of the same roof', deckOfR1],
  ])('keeps the target when it is %s', (_, active) => {
    expect(paintTargetForSelection(selected, active, [])).toEqual({ kind: 'keep' })
  })

  it.each([
    ['a plane of another roof', planeOfR2],
    ['the whole of another roof', wholeRoofR2],
    ['the deck of another roof', deckOfR2],
    ['a wall face', leftOfW1],
    ['no surface', null],
  ])('targets the whole selected roof when the target is %s', (_, active) => {
    expect(paintTargetForSelection(selected, active, [])).toEqual({
      kind: 'select',
      surface: wholeRoofR1,
    })
  })

  it('keeps an active gutter lining of the selected roof, and of no other', () => {
    const liningOf = (roofId: string): SurfaceRef => ({ kind: 'roof-gutter', roofId })
    const target = (roofId: string) => paintTargetForSelection(selected, liningOf(roofId), [])

    expect(target('r1')).toEqual({ kind: 'keep' })
    expect(target('r2')).toEqual({ kind: 'select', surface: wholeRoofR1 })
    expect(target('r10')).toEqual({ kind: 'select', surface: wholeRoofR1 })
  })

  it('keeps the target when the selection holds more than the roof', () => {
    const mixed = new Set([`${ROOF_NODE_PREFIX}r1`, 'wall:w1'])
    expect(paintTargetForSelection(mixed, null, [])).toEqual({ kind: 'keep' })
  })

  it('does not match a roof whose id only starts with the selected roof id', () => {
    const roofR10: SurfaceRef = { kind: 'roof-plane', roofId: 'r10' }
    expect(paintTargetForSelection(selected, roofR10, [])).toEqual({
      kind: 'select',
      surface: wholeRoofR1,
    })
  })
})

describe('paintTargetForSelection with several entities selected, a stack among them', () => {
  const activeFace: SurfaceRef = { kind: 'wall-face', wallId: 'w9', side: 'right' }

  it.each([
    ['two stacks', [`${CHIMNEY_NODE_PREFIX}c1`, `${CHIMNEY_NODE_PREFIX}c2`]],
    ['a stack and a wall', [`${CHIMNEY_NODE_PREFIX}c1`, `${WALL_NODE_PREFIX}w1`]],
  ])('keeps the target when the selection is %s', (_what, ids) => {
    expect(paintTargetForSelection(new Set(ids), activeFace, [])).toEqual({ kind: 'keep' })
  })
})

describe('paintTargetForSelection with a selected chimney stack', () => {
  const selected = new Set([`${CHIMNEY_NODE_PREFIX}c1`])
  const surfaceOfC1: SurfaceRef = { kind: 'chimney', chimneyId: 'c1' }
  const surfaceOfC10: SurfaceRef = { kind: 'chimney', chimneyId: 'c10' }
  const leftOfW1: SurfaceRef = { kind: 'wall-face', wallId: 'w1', side: 'left' }
  const floorOfG: SurfaceRef = { kind: 'floor', floorId: 'g' }
  const wholeRoof: SurfaceRef = { kind: 'roof-plane', roofId: 'c1' }

  it('targets the surface of the stack when nothing is the target', () => {
    expect(paintTargetForSelection(selected, null, [])).toEqual({
      kind: 'select',
      surface: surfaceOfC1,
    })
  })

  it('keeps the target when the surface of the stack is already the target', () => {
    expect(paintTargetForSelection(selected, surfaceOfC1, [])).toEqual({ kind: 'keep' })
  })

  it.each([
    ['the surface of another stack', surfaceOfC10],
    ['a wall face', leftOfW1],
    ['the floor of a room', floorOfG],
    ['a roof that shares the id', wholeRoof],
  ])('targets the surface of the selected stack when the target is %s', (_what, active) => {
    expect(paintTargetForSelection(selected, active, [])).toEqual({
      kind: 'select',
      surface: surfaceOfC1,
    })
  })
})
