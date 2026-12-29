import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { indoorFaceAt, indoorFaces } from './indoor-faces'
import { geometryOfWalls, roomAt } from './indoor-faces-test-support'
import { DEPTH_MM, HOUSE_WALLS, wall } from './outdoor-faces-test-support'

const WEST: Point = { x: 1500, y: 2000 }
const EAST: Point = { x: 4500, y: 2000 }
const IN_THE_HOUSE: Point = { x: 3000, y: 2000 }
const OUT_OF_THE_HOUSE: Point = { x: 3000, y: -2000 }

const divided = geometryOfWalls([
  ...HOUSE_WALLS,
  wall('partition', { x: 3000, y: 0 }, { x: 3000, y: DEPTH_MM }),
])
// A spur through the south wall: one end of it stands in the house and the other outdoors.
const runningOut = geometryOfWalls([...HOUSE_WALLS, wall('spur', IN_THE_HOUSE, OUT_OF_THE_HOUSE)])
const runningIn = geometryOfWalls([...HOUSE_WALLS, wall('spur', OUT_OF_THE_HOUSE, IN_THE_HOUSE)])

describe('indoorFaceAt', () => {
  it.each([
    { alongMm: 1000, inRoom: WEST },
    { alongMm: 4000, inRoom: EAST },
  ])('gives the stretch toward the room at $alongMm mm along a side', ({ alongMm, inRoom }) => {
    const face = indoorFaceAt(indoorFaces(divided), { wallId: 'south', side: 'left', alongMm })

    expect(face).toMatchObject({ wallId: 'south', side: 'left' })
    expect(face?.room.id).toBe(roomAt(divided, inRoom).id)
  })

  it.each([
    { what: 'the outer side of a wall', wallId: 'south', side: 'right' as const, alongMm: 1000 },
    { what: 'the far end of a spur', wallId: 'spur', side: 'left' as const, alongMm: 3000 },
  ])('gives nothing for a place outdoors on $what', ({ wallId, side, alongMm }) => {
    const face = indoorFaceAt(indoorFaces(runningOut), { wallId, side, alongMm })

    expect(face).toBeUndefined()
  })

  it('gives the first stretch of a side with no place', () => {
    const face = indoorFaceAt(indoorFaces(divided), { wallId: 'south', side: 'left' })

    expect(face).toMatchObject({ fromMm: 0, room: { id: roomAt(divided, WEST).id } })
  })

  it('gives, with no place, the first stretch toward a room though the side starts outdoors', () => {
    const face = indoorFaceAt(indoorFaces(runningIn), { wallId: 'spur', side: 'left' })

    expect(face?.fromMm).toBeCloseTo(2000)
  })

  it('gives nothing with no place for a side that faces no room', () => {
    const face = indoorFaceAt(indoorFaces(divided), { wallId: 'south', side: 'right' })

    expect(face).toBeUndefined()
  })
})
