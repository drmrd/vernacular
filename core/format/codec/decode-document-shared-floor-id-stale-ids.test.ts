import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import { exteriorScope, storedRegion } from '../../commands/testing/finish-region-fixture'
import { createChimney, createStair } from '../../model/factories'
import { solidTreatment, surfaceKey } from '../../model/paint'
import {
  SHARED_FLOOR_ID,
  groundStory,
  projectWithFloors,
  upperStory,
} from '../../model/shared-floor-id-test-support'
import type { Project } from '../../model/types'
import { projectRead } from './shared-floor-id-read-test-support'

/** The id that the upper story would get, which a removed floor had. */
const REMOVED_FLOOR_ID = `${SHARED_FLOOR_ID}-2`
const NEXT_FREE_ID = `${SHARED_FLOOR_ID}-3`

const POSITION = { x: 1000, y: 1000 }
const OAK = solidTreatment(colorFromHex('#8a5a2b'), 'matte')

function stairBetween(fromFloorId: string, toFloorId: string): Partial<Project> {
  return { stairs: [createStair({ position: POSITION, connection: { fromFloorId, toFloorId } })] }
}

function finishOf(kind: 'floor' | 'ceiling' | 'story-exterior' | 'story-walls'): Partial<Project> {
  return { paint: { [surfaceKey({ kind, floorId: REMOVED_FLOOR_ID })]: OAK } }
}

describe('the new id of a floor that repeats one, in a file that still names a removed floor', () => {
  it.each<[string, Partial<Project>]>([
    ['a room record', { roomRecords: [{ id: 'r', floorId: REMOVED_FLOOR_ID, boundary: [] }] }],
    ['the start of a stair', stairBetween(REMOVED_FLOOR_ID, SHARED_FLOOR_ID)],
    ['the end of a stair', stairBetween(SHARED_FLOOR_ID, REMOVED_FLOOR_ID)],
    [
      'the base of a chimney stack',
      { chimneys: [createChimney({ position: POSITION, baseFloorId: REMOVED_FLOOR_ID })] },
    ],
    ['the finish of a floor', finishOf('floor')],
    ['the finish of a ceiling', finishOf('ceiling')],
    ['the cladding of a story', finishOf('story-exterior')],
    ['the covering of the walls of a story', finishOf('story-walls')],
    [
      'a finish region outside a story',
      { finishRegions: [storedRegion('base', exteriorScope(REMOVED_FLOOR_ID))] },
    ],
  ])('passes over an id that %s has', (_, leftover) => {
    const stories = projectWithFloors(groundStory(), upperStory())

    const read = projectRead({ ...stories, ...leftover })

    expect(read.floors.map(({ id }) => id)).toEqual([SHARED_FLOOR_ID, NEXT_FREE_ID])
  })
  it('gives the last of three stories the number after the one that the file still uses', () => {
    const stories = projectWithFloors(groundStory(), upperStory(), upperStory('Attic'))

    const read = projectRead({ ...stories, ...finishOf('floor') })

    expect(read.floors.map(({ id }) => id)).toEqual([
      SHARED_FLOOR_ID,
      NEXT_FREE_ID,
      `${SHARED_FLOOR_ID}-4`,
    ])
  })

  it('passes over the id of a floor listed after it', () => {
    const attic = { ...upperStory('Attic'), id: NEXT_FREE_ID }
    const stories = projectWithFloors(groundStory(), upperStory(), attic)

    const read = projectRead({ ...stories, ...finishOf('floor') })

    expect(read.floors.map(({ id }) => id)).toEqual([
      SHARED_FLOOR_ID,
      `${SHARED_FLOOR_ID}-4`,
      NEXT_FREE_ID,
    ])
  })
})
