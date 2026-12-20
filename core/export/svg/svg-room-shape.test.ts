import { describe, expect, it } from 'vitest'
import { WIDE_ROOM_CENTER } from '../../scene/room-cut-test-support'
import {
  centerStackProject,
  coveredRoomProject,
  dividedRoomProject,
  groundRoomAt,
  pathDataOf,
  projectedPlanRings,
  ringsOfPathData,
  viewOf,
  voidAndStackProject,
} from './svg-room-cut-test-support'
import { createSingleRoomProject, soleDerivedRoom } from './svg-plan-exporter-test-fixtures'
import { svgRoomShape } from './svg-room-shape'

const SMALL_ROOM_PROBE = { x: 500, y: 500 }
const NARROW_PROBE = { x: 500, y: 500 }
const ROOM_FILL = '#eef2f6'

describe('svgRoomShape for a room that no stack cuts', () => {
  it('is the filled polygon of the room outline with the room id', () => {
    const room = soleDerivedRoom(createSingleRoomProject())

    expect(svgRoomShape(room, viewOf(room))).toBe(
      `<polygon points="100,3100 4100,3100 4100,100 100,100" fill="${ROOM_FILL}" data-node-id="${room.id}"/>`,
    )
  })
})

describe('svgRoomShape for a room with a stack in it', () => {
  const room = groundRoomAt(centerStackProject(), WIDE_ROOM_CENTER)
  const view = viewOf(room)
  const shape = svgRoomShape(room, view)

  it('is one even-odd path with the room fill and the room id, and no polygon', () => {
    expect(shape).toMatch(/^<path /)
    expect(shape).toContain('fill-rule="evenodd"')
    expect(shape).toContain(`fill="${ROOM_FILL}"`)
    expect(shape).toContain(`data-node-id="${room.id}"`)
    expect(shape).not.toContain('<polygon')
  })

  it('has one closed subpath for the room outline and one for the hole under the stack', () => {
    const rings = ringsOfPathData(pathDataOf(shape) ?? '')

    expect(rings.map(({ closed }) => closed)).toEqual([true, true])
    expect(rings.map(({ points }) => points)).toEqual(projectedPlanRings(room, view))
    expect(rings[1]?.points).toHaveLength(4)
  })
})

describe('svgRoomShape for a room that a stack divides in two', () => {
  const room = groundRoomAt(dividedRoomProject(), NARROW_PROBE)
  const view = viewOf(room)

  it('has one closed subpath for each piece and none for a hole', () => {
    const rings = ringsOfPathData(pathDataOf(svgRoomShape(room, view)) ?? '')

    expect(room.cut?.plan).toHaveLength(2)
    expect(rings.map(({ closed }) => closed)).toEqual([true, true])
    expect(rings.map(({ points }) => points)).toEqual(projectedPlanRings(room, view))
  })
})

describe('svgRoomShape for a room with a void in it and a stack in the floor around it', () => {
  const room = groundRoomAt(voidAndStackProject(), SMALL_ROOM_PROBE)
  const view = viewOf(room)

  it('has a closed subpath for the outline, the void, and the hole under the stack', () => {
    const rings = ringsOfPathData(pathDataOf(svgRoomShape(room, view)) ?? '')

    expect(room.holes).toHaveLength(1)
    expect(room.cut?.plan).toHaveLength(1)
    expect(room.cut?.plan[0]?.holes).toHaveLength(2)
    expect(rings.map(({ closed }) => closed)).toEqual([true, true, true])
    expect(rings.map(({ points }) => points)).toEqual(projectedPlanRings(room, view))
  })
})

describe('svgRoomShape for a room that a stack covers whole', () => {
  const room = groundRoomAt(coveredRoomProject(), NARROW_PROBE)

  it('writes no path with empty data and no polygon of the room', () => {
    const shape = svgRoomShape(room, viewOf(room))

    expect(room.cut?.plan).toEqual([])
    expect(shape).not.toContain('d=""')
    expect(shape).not.toContain('<polygon')
  })
})
