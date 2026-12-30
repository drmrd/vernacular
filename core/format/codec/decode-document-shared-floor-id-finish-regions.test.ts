import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import {
  exteriorScope,
  regionKey,
  roomScope,
  storedRegion,
} from '../../commands/testing/finish-region-fixture'
import type { FinishRegion } from '../../model/finish-regions'
import { solidTreatment } from '../../model/paint'
import {
  SHARED_FLOOR_ID,
  groundStory,
  projectWithFloors,
  upperStory,
} from '../../model/shared-floor-id-test-support'
import type { Floor, Project } from '../../model/types'
import {
  projectRead,
  roomOn,
  savedAndReadAgain,
  withRoomWalls,
} from './shared-floor-id-read-test-support'

const SAGE = solidTreatment(colorFromHex('#9aa583'), 'satin')
const BRICK_RED = solidTreatment(colorFromHex('#8c3b2a'), 'matte')

const UPPER_ID = `${SHARED_FLOOR_ID}-2`
const ATTIC_ID = `${SHARED_FLOOR_ID}-3`

const BASE = storedRegion('base', exteriorScope(SHARED_FLOOR_ID))
const BELT = storedRegion('belt', exteriorScope(SHARED_FLOOR_ID))

/** The stories have the same walls, so a record of one room names a room on each of them. */
function copiedStories(...upperNames: string[]): Floor[] {
  const stories = [groundStory(), ...upperNames.map((name) => upperStory(name))]
  return stories.map((story) => withRoomWalls(story, 'copied'))
}

const PARLOR = roomOn('Parlor', withRoomWalls(groundStory(), 'copied'))
const WAINSCOT = storedRegion('wainscot', roomScope(PARLOR.id))
const FRIEZE = storedRegion('frieze', roomScope(PARLOR.id))

function readWith(floors: readonly Floor[], stored: Partial<Project>): Project {
  return projectRead({ ...projectWithFloors(...floors), ...stored })
}

describe('decoding the finish regions outside stories that share an id', () => {
  it('gives each later story a copy of each region, in the order of the list', () => {
    const named: FinishRegion = { ...BASE, name: 'Water table' }

    const read = readWith(copiedStories('Upper floor', 'Attic'), { finishRegions: [named, BELT] })

    expect(read.floors.map(({ id }) => id)).toEqual([SHARED_FLOOR_ID, UPPER_ID, ATTIC_ID])
    expect(read.finishRegions).toEqual([
      named,
      { ...named, id: 'base-2', scope: exteriorScope(UPPER_ID) },
      { ...named, id: 'base-3', scope: exteriorScope(ATTIC_ID) },
      BELT,
      { ...BELT, id: 'belt-2', scope: exteriorScope(UPPER_ID) },
      { ...BELT, id: 'belt-3', scope: exteriorScope(ATTIC_ID) },
    ])
  })

  it('gives each copy the finish of its region, and none to the copy of a bare region', () => {
    const stored = { [regionKey('base')]: BRICK_RED }

    const read = readWith(copiedStories('Upper floor', 'Attic'), {
      finishRegions: [BASE, BELT],
      paint: stored,
    })

    expect(read.paint).toStrictEqual({
      ...stored,
      [regionKey('base-2')]: BRICK_RED,
      [regionKey('base-3')]: BRICK_RED,
    })
  })

  it('passes over an id that a region of the file already has', () => {
    const other = storedRegion('base-2', exteriorScope('floor-removed'))

    const read = readWith(copiedStories('Upper floor'), { finishRegions: [BASE, other] })

    expect(read.finishRegions).toEqual([
      BASE,
      { ...BASE, id: 'base-3', scope: exteriorScope(UPPER_ID) },
      other,
    ])
  })
})

describe('decoding the finish regions of one room when floors share an id', () => {
  it('gives each copy of the record a copy of each region of the room, with its finish', () => {
    const stored = { [regionKey('wainscot')]: SAGE }

    const read = readWith(copiedStories('Upper floor'), {
      roomRecords: [PARLOR],
      finishRegions: [WAINSCOT, FRIEZE],
      paint: stored,
    })

    expect(read.roomRecords?.map(({ id }) => id)).toEqual([PARLOR.id, 'room-parlor-2'])
    expect(read.finishRegions).toEqual([
      WAINSCOT,
      { ...WAINSCOT, id: 'wainscot-2', scope: roomScope('room-parlor-2') },
      FRIEZE,
      { ...FRIEZE, id: 'frieze-2', scope: roomScope('room-parlor-2') },
    ])
    expect(read.paint).toStrictEqual({ ...stored, [regionKey('wainscot-2')]: SAGE })
  })

  it('keeps one region when the record of its room moves to a later floor', () => {
    const upper = withRoomWalls(upperStory(), 'upper')
    const nursery = roomOn('Nursery', upper)
    const frieze = storedRegion('frieze', roomScope(nursery.id))

    const read = readWith([withRoomWalls(groundStory(), 'ground'), upper], {
      roomRecords: [nursery],
      finishRegions: [frieze],
    })

    expect(read.roomRecords).toEqual([{ ...nursery, floorId: UPPER_ID }])
    expect(read.finishRegions).toEqual([frieze])
  })
})

describe('saving the repaired finish regions of floors that shared an id', () => {
  it('reads the saved file again with nothing left to repair or to change', () => {
    const stored: Project = {
      ...projectWithFloors(...copiedStories('Upper floor')),
      roomRecords: [PARLOR],
      finishRegions: [BASE, WAINSCOT],
      paint: { [regionKey('base')]: BRICK_RED, [regionKey('wainscot')]: SAGE },
    }
    const read = projectRead(stored)

    const again = savedAndReadAgain(read, stored)

    expect(again.floorIdsReplaced).toBe(false)
    expect({ ...again.project, meta: read.meta }).toEqual(read)
  })
})

describe('decoding a file whose floors share an id and that has no finish region', () => {
  it('adds no list of regions', () => {
    const read = readWith(copiedStories('Upper floor'), { roomRecords: [PARLOR] })

    expect(read).not.toHaveProperty('finishRegions')
  })
})

// A region can outlive the record of its room, and a finish can outlive its region.
describe('the new ids of copies, in a file that still names a removed room or region', () => {
  it('passes over the id of a removed record that a region still has', () => {
    const orphan = storedRegion('orphan', roomScope('room-parlor-2'))

    const read = readWith(copiedStories('Upper floor'), {
      roomRecords: [PARLOR],
      finishRegions: [orphan],
    })

    expect(read.roomRecords?.map(({ id }) => id)).toEqual([PARLOR.id, 'room-parlor-3'])
    expect(read.finishRegions).toEqual([orphan])
  })

  it('passes over the id of a removed region that a finish still has', () => {
    const stored = { [regionKey('base-2')]: BRICK_RED }

    const read = readWith(copiedStories('Upper floor'), { finishRegions: [BASE], paint: stored })

    expect(read.finishRegions?.map(({ id }) => id)).toEqual(['base', 'base-3'])
    expect(read.paint).toStrictEqual(stored)
  })
})
