import { describe, expect, it } from 'vitest'
import type { Point, RoomRecord } from '../model/types'
import type { PlanRoom } from './wall-face-records'
import { bindRoomRecords } from './room-records'

const OUTSIDE_EVERY_ROOM: Point = { x: -50000, y: -50000 }
const SIZE_MM = 4000

/** A square room at a horizontal slot of its own, so that no two rooms overlap. */
function squareRoom(slot: number, wallIds: readonly string[]): PlanRoom {
  const left = slot * 10000
  const ring: Point[] = [
    { x: left, y: 0 },
    { x: left + SIZE_MM, y: 0 },
    { x: left + SIZE_MM, y: SIZE_MM },
    { x: left, y: SIZE_MM },
  ]
  return {
    id: `room:faces:${wallIds.join('|')}`,
    polygon: ring,
    clearPolygon: ring,
    outerPolygon: ring,
    area: SIZE_MM * SIZE_MM,
    wallIds: [...wallIds],
    faces: wallIds.map((wallId) => ({ wallId, side: 'positive' as const })),
  }
}

const INSIDE_FIRST_ROOM: Point = { x: SIZE_MM / 2, y: SIZE_MM / 2 }

/** A record of these walls. The fields are taken as a file may hold them, undefined values too. */
function record(
  id: string,
  wallIds: readonly string[],
  { anchor = OUTSIDE_EVERY_ROOM, ...fields }: Record<string, unknown> & { anchor?: Point } = {},
): RoomRecord {
  const boundary = wallIds.map((wallId) => ({ wallId, side: 'positive' as const }))
  return Object.assign({ id, boundary, anchor }, fields)
}

const ROOM = squareRoom(0, ['a', 'b', 'c', 'd'])

describe('bindRoomRecords with a record that holds only an empty name', () => {
  it.each([
    { held: 'an empty name', fields: { name: '' } },
    { held: 'a name of spaces', fields: { name: '   ' } },
    { held: 'an empty name and a key with no value', fields: { name: '', purpose: undefined } },
  ])('gives the room to a named record that matches less, against $held', ({ fields }) => {
    const empty = record('empty', ['a', 'b'], fields)
    const named = record('named', ['a', 'x'], { name: 'Kitchen', anchor: INSIDE_FIRST_ROOM })

    const binding = bindRoomRecords([ROOM], [empty, named])

    expect([...binding.recordByRoom]).toEqual([[0, 'named']])
    expect(binding.unbound).toEqual(['empty'])
  })

  it('gives the room to a named record that matches by its anchor only', () => {
    const empty = record('empty', ['a', 'b'], { name: '' })
    const named = record('named', ['gone'], { name: 'Kitchen', anchor: INSIDE_FIRST_ROOM })

    const binding = bindRoomRecords([ROOM], [empty, named])

    expect([...binding.recordByRoom]).toEqual([[0, 'named']])
  })

  it('binds a named record first also when both match by their anchor only', () => {
    const empty = record('empty', ['gone'], { name: '', anchor: INSIDE_FIRST_ROOM })
    const named = record('named', ['gone'], { name: 'Kitchen', anchor: INSIDE_FIRST_ROOM })

    const binding = bindRoomRecords([ROOM], [empty, named])

    expect([...binding.recordByRoom]).toEqual([[0, 'named']])
    expect(binding.unbound).toEqual(['empty'])
  })

  it.each([
    { held: 'a name', fields: { name: 'Kitchen' } },
    { held: 'only an empty name', fields: { name: '' } },
  ])(
    'gives no second room by its anchor to a record with $held bound by its faces',
    ({ fields }) => {
      const rooms = [ROOM, squareRoom(1, ['e'])]
      const bound = record('bound', ['a'], { ...fields, anchor: { x: 12000, y: 2000 } })

      const binding = bindRoomRecords(rooms, [bound])

      expect([...binding.recordByRoom]).toEqual([[0, 'bound']])
    },
  )

  it('lists the records that found no room in input order', () => {
    const empty = record('empty', ['a'], { name: '' })
    const named = record('named', ['a'], { name: 'Kitchen' })
    const gone = record('gone', ['missing'], { name: 'Study' })

    const binding = bindRoomRecords([ROOM], [empty, named, gone])

    expect(binding.unbound).toEqual(['empty', 'gone'])
  })

  it.each([
    { by: 'its faces', wallIds: ['e'], anchor: OUTSIDE_EVERY_ROOM },
    { by: 'its anchor', wallIds: ['gone'], anchor: { x: 12000, y: 2000 } },
  ])('still binds it by $by to a room that no other record wants', ({ wallIds, anchor }) => {
    const rooms = [ROOM, squareRoom(1, ['e'])]
    const named = record('named', ['a'], { name: 'Kitchen' })
    const empty = record('empty', wallIds, { name: '', anchor })

    const binding = bindRoomRecords(rooms, [empty, named])

    expect(binding.recordByRoom.get(1)).toBe('empty')
    expect(binding.recordByRoom.get(0)).toBe('named')
    expect(binding.unbound).toEqual([])
  })

  it.each([
    { held: 'no field at all', fields: {} },
    { held: 'a name whose value is undefined', fields: { name: undefined } },
    { held: 'an empty name and a ceiling height', fields: { name: '', ceilingHeight: 2700 } },
  ])('leaves a record with $held in its place in the order', ({ fields }) => {
    const earlier = record('earlier', ['a'], fields)
    const named = record('named', ['a'], { name: 'Kitchen' })

    const binding = bindRoomRecords([ROOM], [earlier, named])

    expect([...binding.recordByRoom]).toEqual([[0, 'earlier']])
  })
})
