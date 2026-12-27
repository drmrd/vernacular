import { describe, expect, it } from 'vitest'
import {
  floorOf,
  namedRecord,
  projectOf,
  STUDY_LABEL,
} from '../commands/testing/room-name-fixtures'
import {
  closedWalls,
  GROUND_FLOOR_ID,
  rectangleCorners,
} from '../commands/testing/room-record-fixtures'
import type { Wall } from '../model/types'
import { returnAnchorsToTheirRooms } from './room-records-rebind'

const STUDY = closedWalls('study', rectangleCorners({ x: 6000, y: 300 }, { x: 10000, y: 3300 }))
/** Around the anchor of the study. */
const CLOSET = closedWalls('closet', rectangleCorners({ x: 7500, y: 1000 }, { x: 8500, y: 2000 }))
/** Across the south-west corner of the study, clear of the closet. The overlap has two of its walls. */
const PARLOR_ACROSS_A_CORNER = closedWalls(
  'parlor',
  rectangleCorners({ x: 3000, y: 0 }, { x: 7000, y: 3000 }),
)

/** The study and the walls beside it, with its anchor returned when the study is one of `ids`. */
function returned(wallsBeside: readonly Wall[], ids: readonly string[]) {
  const study = namedRecord(floorOf(STUDY), 'study-0', STUDY_LABEL)
  const project = projectOf(floorOf([...STUDY, ...wallsBeside]), [study])
  return { project, after: returnAnchorsToTheirRooms(project, [GROUND_FLOOR_ID], new Set(ids)) }
}

describe('returning the anchor of a record to its room', () => {
  it('leaves a record that it is not told to return', () => {
    const { project, after } = returned(CLOSET, ['another record'])

    expect(after).toBe(project)
  })

  it('moves the anchor out of a closet and keeps the faces', () => {
    const { project, after } = returned(CLOSET, [STUDY_LABEL.name])

    const [before] = project.roomRecords!
    expect(after.roomRecords).toEqual([{ ...before, anchor: { x: 6778.5, y: 1500 } }])
  })

  it('moves the anchor out of a closet when a third room cuts a corner off the room', () => {
    const { after } = returned([...PARLOR_ACROSS_A_CORNER, ...CLOSET], [STUDY_LABEL.name])

    expect(after.roomRecords?.[0]?.anchor).not.toEqual(STUDY_LABEL.anchor)
  })
})
