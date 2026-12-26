import { describe, it, expect } from 'vitest'
import { roomSceneNodeEqual } from './room-scene-node-equal'
import type { RoomCut, RoomSceneNode } from '../../core'
import {
  DIVIDER_CENTER,
  NARROW_ROOM,
  WIDE_ROOM,
  stackAt,
} from '../../core/scene/room-cut-test-support'
import { sceneNode } from '../../core/scene/scene-node-test-support'
import { roomWith } from '../scene/room-cut-test-support'

// Derived room nodes have no source object: the deriver produces fresh arrays
// every derivation, so equality must compare the shell geometry by value, not by
// array reference. Named coordinate/area constants keep the literals out of the
// no-magic-numbers rule and document the square room these fixtures describe.
const SPAN = 4000
const AREA = SPAN * SPAN
const CEILING = 2700
const SLAB = 362
const MOVED = 4500
const HOLE_INSET = 1000
const HOLE_SIDE = 2000

// A square outline whose corners are rebuilt as fresh objects on each call, so
// two builds share no array or point instance even when the numbers match.
function squareOutline(): RoomSceneNode['polygon'] {
  return [
    { x: 0, y: 0 },
    { x: SPAN, y: 0 },
    { x: SPAN, y: SPAN },
    { x: 0, y: SPAN },
  ]
}

function squareHole(): RoomSceneNode['polygon'] {
  return [
    { x: HOLE_INSET, y: HOLE_INSET },
    { x: HOLE_SIDE, y: HOLE_INSET },
    { x: HOLE_SIDE, y: HOLE_SIDE },
    { x: HOLE_INSET, y: HOLE_SIDE },
  ]
}

// A fully-populated room node whose every array is freshly allocated. Each call
// yields equal numbers in distinct instances so callers can mutate one copy and
// compare it against an untouched twin.
function roomNode(): RoomSceneNode {
  return sceneNode<RoomSceneNode>({
    id: 'room:r',
    kind: 'room',
    floorId: 'g',
    polygon: squareOutline(),
    clearPolygon: squareOutline(),
    outerPolygon: squareOutline(),
    holes: [squareHole()],
    clearHoles: [squareHole()],
    area: AREA,
    name: 'Parlor',
    ceilingHeight: CEILING,
  })
}

describe('roomSceneNodeEqual', () => {
  it('treats nodes with equal values held in distinct array instances as equal', () => {
    const a = roomNode()
    const b = roomNode()

    expect(a.polygon).not.toBe(b.polygon)
    expect(a.holes).not.toBe(b.holes)
    expect(roomSceneNodeEqual(a, b)).toBe(true)
  })

  it('treats nodes that differ only in clearHoles as unequal', () => {
    const a = roomNode()
    const b = { ...roomNode(), clearHoles: [squareOutline()] }

    expect(roomSceneNodeEqual(a, b)).toBe(false)
  })

  it('treats a moved polygon point as unequal', () => {
    const a = roomNode()
    const b = roomNode()
    b.polygon[1] = { x: MOVED, y: 0 }

    expect(roomSceneNodeEqual(a, b)).toBe(false)
  })

  it('treats a moved clearPolygon point as unequal', () => {
    const a = roomNode()
    const b = roomNode()
    b.clearPolygon[1] = { x: MOVED, y: 0 }

    expect(roomSceneNodeEqual(a, b)).toBe(false)
  })

  it('treats a moved outerPolygon point as unequal', () => {
    const a = roomNode()
    const b = roomNode()
    b.outerPolygon = [
      { x: 0, y: 0 },
      { x: MOVED, y: 0 },
      { x: SPAN, y: SPAN },
      { x: 0, y: SPAN },
    ]

    expect(roomSceneNodeEqual(a, b)).toBe(false)
  })

  it('treats a present outerPolygon against an absent one as unequal', () => {
    const a = roomNode()
    const b = roomNode()
    delete b.outerPolygon

    expect(roomSceneNodeEqual(a, b)).toBe(false)
  })

  it('treats a moved hole ring point as unequal', () => {
    const a = roomNode()
    const b = roomNode()
    b.holes = [
      [
        { x: HOLE_INSET, y: HOLE_INSET },
        { x: MOVED, y: HOLE_INSET },
        { x: HOLE_SIDE, y: HOLE_SIDE },
        { x: HOLE_INSET, y: HOLE_SIDE },
      ],
    ]

    expect(roomSceneNodeEqual(a, b)).toBe(false)
  })

  it('treats a different number of hole rings as unequal', () => {
    const a = roomNode()
    const b = roomNode()
    b.holes = [squareHole(), squareHole()]

    expect(roomSceneNodeEqual(a, b)).toBe(false)
  })

  it('treats a present holes ring against an absent one as unequal', () => {
    const a = roomNode()
    const b = roomNode()
    delete b.holes

    expect(roomSceneNodeEqual(a, b)).toBe(false)
  })

  it('treats a different area as unequal', () => {
    const a = roomNode()
    const b = roomNode()
    b.area = AREA + 1

    expect(roomSceneNodeEqual(a, b)).toBe(false)
  })

  it('treats a different name as unequal', () => {
    const a = roomNode()
    const b = roomNode()
    b.name = 'Kitchen'

    expect(roomSceneNodeEqual(a, b)).toBe(false)
  })

  it('treats a present name against an absent one as unequal', () => {
    const a = roomNode()
    const b = roomNode()
    delete b.name

    expect(roomSceneNodeEqual(a, b)).toBe(false)
  })

  it('treats a different ceilingHeight as unequal', () => {
    const a = roomNode()
    const b = roomNode()
    b.ceilingHeight = CEILING + 1

    expect(roomSceneNodeEqual(a, b)).toBe(false)
  })

  it('treats a present ceilingHeight against an absent one as unequal', () => {
    const a = roomNode()
    const b = roomNode()
    delete b.ceilingHeight

    expect(roomSceneNodeEqual(a, b)).toBe(false)
  })

  it('treats a room open to the sky against one with no flag as unequal in both orders', () => {
    const open = roomNode()
    open.openToSky = true
    const ordinary = roomNode()

    expect(roomSceneNodeEqual(open, ordinary)).toBe(false)
    expect(roomSceneNodeEqual(ordinary, open)).toBe(false)
  })

  it('treats the same id with otherwise equal fields as equal', () => {
    const a = roomNode()
    const b = roomNode()

    expect(a.id).toBe(b.id)
    expect(roomSceneNodeEqual(a, b)).toBe(true)
  })

  it('treats a different id as unequal', () => {
    const a = roomNode()
    const b = roomNode()
    b.id = 'room:other'

    expect(roomSceneNodeEqual(a, b)).toBe(false)
  })
})

describe('roomSceneNodeEqual on the floor structure under a room', () => {
  it('treats a different slabThickness as unequal', () => {
    const a = { ...roomNode(), slabThickness: SLAB }
    const b = { ...roomNode(), slabThickness: SLAB + 1 }

    expect(roomSceneNodeEqual(a, b)).toBe(false)
  })

  it('treats a present slabThickness against an absent one as unequal in both orders', () => {
    const upper = { ...roomNode(), slabThickness: SLAB }
    const lowest = roomNode()

    expect(roomSceneNodeEqual(upper, lowest)).toBe(false)
    expect(roomSceneNodeEqual(lowest, upper)).toBe(false)
  })
})

const DIVIDING_STACK = { width: 1400, depth: 1100 }
const REGION_FIELDS = ['plan', 'clear', 'outer', 'ceiling'] as const

describe('roomSceneNodeEqual on a room with a cut', () => {
  function cutRoom(position = { x: 2000, y: 2000 }): RoomSceneNode {
    return roomWith(WIDE_ROOM, [stackAt(position)])
  }

  // Wider than the room's walls reach, so even the outer region falls into two pieces.
  function dividedRoom(): RoomSceneNode {
    return roomWith(NARROW_ROOM, [stackAt(DIVIDER_CENTER, DIVIDING_STACK)])
  }

  function cutOf(room: RoomSceneNode): RoomCut {
    if (room.cut === undefined) throw new Error('the room has no cut')
    return room.cut
  }

  function withCut(room: RoomSceneNode, cut: RoomCut): RoomSceneNode {
    return { ...room, cut }
  }

  it('treats two cuts built separately with equal values as equal', () => {
    const a = cutRoom()
    const b = cutRoom()

    expect(a.cut).toBeDefined()
    expect(a.cut).not.toBe(b.cut)
    expect(a.cut?.clear[0]).not.toBe(b.cut?.clear[0])
    expect(roomSceneNodeEqual(a, b)).toBe(true)
  })

  it('treats two rooms that a stack divides, built separately, as equal', () => {
    expect(dividedRoom().cut?.clear).toHaveLength(2)
    expect(roomSceneNodeEqual(dividedRoom(), dividedRoom())).toBe(true)
  })

  it('treats two rooms of equal area whose stacks sit in different places as unequal', () => {
    const a = cutRoom({ x: 2000, y: 2000 })
    const b = cutRoom({ x: 4000, y: 2000 })

    expect(a.area).toBe(b.area)
    expect(roomSceneNodeEqual(a, b)).toBe(false)
  })

  it('treats a room with a cut against the same room with none as unequal in both orders', () => {
    const cut = cutRoom()
    const uncut: RoomSceneNode = { ...cut }
    delete (uncut as { cut?: RoomCut }).cut

    expect(roomSceneNodeEqual(cut, uncut)).toBe(false)
    expect(roomSceneNodeEqual(uncut, cut)).toBe(false)
  })

  it('treats two cuts that differ only in the ceiling as unequal', () => {
    const a = cutRoom()
    const closed = [{ outline: a.clearPolygon, holes: [] }]
    const b = withCut(cutRoom(), { ...cutOf(cutRoom()), ceiling: closed })

    expect(cutOf(a).ceiling).not.toEqual(closed)
    expect(b.area).toBe(a.area)
    expect(cutOf(b).clear).toEqual(cutOf(a).clear)
    expect(cutOf(b).plan).toEqual(cutOf(a).plan)
    expect(cutOf(b).outer).toEqual(cutOf(a).outer)
    expect(roomSceneNodeEqual(a, b)).toBe(false)
  })

  it.each(REGION_FIELDS)(
    'treats a piece with its holes dropped from the %s regions as unequal',
    (field) => {
      const a = cutRoom()
      const [piece, ...rest] = cutOf(a)[field]
      const b = withCut(cutRoom(), {
        ...cutOf(cutRoom()),
        [field]: [{ outline: piece!.outline, holes: [] }, ...rest],
      })

      expect(piece!.holes).toHaveLength(1)
      expect(roomSceneNodeEqual(a, b)).toBe(false)
    },
  )

  it.each(REGION_FIELDS)(
    'treats the %s pieces of a divided room in another order as unequal',
    (field) => {
      const a = dividedRoom()
      const b = withCut(dividedRoom(), {
        ...cutOf(dividedRoom()),
        [field]: [...cutOf(dividedRoom())[field]].reverse(),
      })

      expect(cutOf(a)[field]).toHaveLength(2)
      expect(roomSceneNodeEqual(a, b)).toBe(false)
    },
  )
})
