import { describe, expect, it } from 'vitest'
import type { Wall } from '../model/types'
import { LEFT, houseInput, partitioned } from './finish-region-covers-test-support'
import { ringWalls, roomRecord, wall } from './outdoor-faces-test-support'
import { AROUND_LEFT_ROOM, faceLines, BETWEEN_ITS_ENDS } from './scope-faces-test-support'

function roomLines(walls: readonly Wall[], boundary: readonly string[]): string[] {
  const record = roomRecord(boundary, { id: 'left-room', anchor: { x: 500, y: 2000 } })
  return faceLines(houseInput({ walls, records: [record] }), LEFT)
}

describe('scopeFaces of a room with more than one way around', () => {
  it('lists the outline before a ring inside it when the walls are drawn in mixed directions', () => {
    const outline = [
      wall('south', { x: 0, y: 0 }, { x: 6000, y: 0 }),
      wall('east', { x: 6000, y: 4000 }, { x: 6000, y: 0 }),
      wall('north', { x: 6000, y: 4000 }, { x: 0, y: 4000 }),
      wall('west', { x: 0, y: 0 }, { x: 0, y: 4000 }),
    ]
    const ring = ringWalls('ring', { x: 1000, y: 600 }, { x: 5000, y: 3400 })

    const lines = roomLines(
      [...ring, ...outline],
      outline.map(({ id }) => id),
    )

    expect(lines).toEqual([
      'south left: west right start | east right end',
      'east right: north left start | south left end',
      'north left: east right start | west right end',
      'west right: south left start | north left end',
      'ring-south right: ring-west right end | ring-east right start',
      'ring-west right: ring-north right end | ring-south right start',
      'ring-north right: ring-east right end | ring-west right start',
      'ring-east right: ring-south right end | ring-north right start',
    ])
  })

  it('lists a ring, then a stub, then a free-standing wall, whatever the order of the file', () => {
    const rail = wall('rail', { x: 2000, y: 2000 }, { x: 2500, y: 2000 })
    const stub = wall('stub', { x: 1500, y: 0 }, { x: 1500, y: 1000 })
    const ring = ringWalls('ring', { x: 500, y: 500 }, { x: 1200, y: 1200 })

    const lines = faceLines(houseInput({ walls: [rail, stub, ...ring, ...partitioned()] }), LEFT)

    expect(lines).toEqual([
      ...AROUND_LEFT_ROOM,
      'ring-south right: ring-west right end | ring-east right start',
      'ring-west right: ring-north right end | ring-south right start',
      'ring-north right: ring-east right end | ring-west right start',
      'ring-east right: ring-south right end | ring-north right start',
      `stub left: south left ${BETWEEN_ITS_ENDS} | none`,
      `stub right: south left ${BETWEEN_ITS_ENDS} | none`,
      'rail left: none | none',
      'rail right: none | none',
    ])
  })

  it('names no neighbor that is hidden in the thickness of the wall it meets', () => {
    const corner = { x: 0, y: 3960 }
    const walls = [
      wall('south', { x: 0, y: 0 }, { x: 6000, y: 0 }),
      wall('east', { x: 6000, y: 0 }, { x: 6000, y: 4000 }),
      wall('north', { x: 6000, y: 4000 }, { x: 0, y: 4000 }),
      wall('jog', { x: 0, y: 4000 }, corner),
      wall('west', corner, { x: 0, y: 0 }),
    ]

    const lines = roomLines(
      walls,
      walls.map(({ id }) => id),
    )

    expect(lines).toEqual([
      'south left: west left end | east left start',
      'east left: south left end | north left start',
      'north left: east left end | west left start',
      'west left: north left end | south left start',
    ])
  })
})
