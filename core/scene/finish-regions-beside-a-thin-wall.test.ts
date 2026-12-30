import { describe, expect, it } from 'vitest'
import type { FinishRegionScope } from '../model/finish-regions'
import type { RoomRecord, Wall } from '../model/types'
import { band, coverLines, extentText, houseInput, side } from './finish-region-covers-test-support'
import { HOUSE_WALLS, roomRecord, wall } from './outdoor-faces-test-support'

const THICK_MM = 450
const THIN_MM = 114
const SHARP_ANGLE_RAD = Math.PI / 9
const EAST_CENTERLINE_X_MM = 6000

/**
 * A partition from the south west corner of a house with thick walls. It leaves the south wall at
 * 20 degrees, so it ends on the inside face of that wall and not at the corner.
 */
const PARTITION: Wall = {
  ...wall(
    'partition',
    { x: 0, y: 0 },
    { x: EAST_CENTERLINE_X_MM, y: EAST_CENTERLINE_X_MM * Math.tan(SHARP_ANGLE_RAD) },
  ),
  thickness: THIN_MM,
}

const WALLS: readonly Wall[] = [
  ...HOUSE_WALLS.map((each) => ({ ...each, thickness: THICK_MM })),
  PARTITION,
]

const SOUTH_ROOM: RoomRecord = roomRecord(['south', 'east', 'partition'], {
  id: 'south-room',
  anchor: { x: 4500, y: 700 },
})
const SOUTH_ROOM_SCOPE: FinishRegionScope = { kind: 'room', roomRecordId: 'south-room' }
const SOUTH_FACE = side('south', 'left')

/** Where the face of the partition toward the south room reaches the face of the south wall. */
const PARTITION_FACE_MM = 785

describe('a finish region beside a thin wall that ends on a thicker one', () => {
  it('measures the face from the partition and not from the corner behind it', () => {
    const input = houseInput({ walls: WALLS, records: [SOUTH_ROOM] })

    expect(extentText(input, SOUTH_ROOM_SCOPE, SOUTH_FACE)).toBe(
      `${PARTITION_FACE_MM} to 5775 at 0 to 2400`,
    )
  })

  it('covers nothing behind the partition, where the other room shows the thick wall', () => {
    const wainscot = band('wainscot', SOUTH_ROOM_SCOPE)
    const input = houseInput({ walls: WALLS, records: [SOUTH_ROOM], regions: [wainscot] })

    expect(coverLines(input).filter((line) => line.startsWith('south'))).toEqual([
      `south left wainscot: ${PARTITION_FACE_MM} to 5775 at 0 to 900`,
    ])
  })
})
