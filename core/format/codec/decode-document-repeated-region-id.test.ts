import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import { removeFinishRegion } from '../../commands/handlers/finish-region-commands'
import { removeFloor } from '../../commands/handlers/project-commands'
import {
  exteriorScope,
  regionKey,
  roomScope,
  storedRegion,
} from '../../commands/testing/finish-region-fixture'
import { dispatcherFor } from '../../commands/testing/room-record-fixtures'
import type { FinishRegion } from '../../model/finish-regions'
import { solidTreatment, type SurfaceTreatment } from '../../model/paint'
import {
  SHARED_FLOOR_ID,
  groundStory,
  projectWithFloors,
  upperStory,
} from '../../model/shared-floor-id-test-support'
import type { Project } from '../../model/types'
import {
  projectRead,
  roomOn,
  savedAndReadAgain,
  withRoomWalls,
} from './shared-floor-id-read-test-support'

const SAGE = solidTreatment(colorFromHex('#9aa583'), 'satin')
const BRICK_RED = solidTreatment(colorFromHex('#8c3b2a'), 'matte')

const UPPER_ID = 'floor-upper'

const STORY = withRoomWalls(groundStory(), 'copied')
const PARLOR = roomOn('Parlor', STORY)

/** Three regions that a file edited by hand gives one id. */
const OUTSIDE: FinishRegion = {
  ...storedRegion('base', exteriorScope(SHARED_FLOOR_ID)),
  name: 'Water table',
}
const IN_ROOM: FinishRegion = { ...storedRegion('base', roomScope(PARLOR.id)), name: 'Dado' }
const THIRD: FinishRegion = { ...storedRegion('base', roomScope(PARLOR.id)), name: 'Frieze' }
const BELT = storedRegion('belt', exteriorScope(SHARED_FLOOR_ID))

function fileWith(
  finishRegions: FinishRegion[],
  paint?: Record<string, SurfaceTreatment>,
): Project {
  const project = { ...projectWithFloors(STORY), roomRecords: [PARLOR], finishRegions }
  return paint ? { ...project, paint } : project
}

function paintOf(finish: SurfaceTreatment, ...ids: string[]) {
  return Object.fromEntries(ids.map((id) => [regionKey(id), finish]))
}

function idsOf(project: Project): string[] {
  return (project.finishRegions ?? []).map(({ id }) => id)
}

/** A room region and an outside region with one id, and the one finish that the id has. */
const PAINTED_REPEAT = fileWith([OUTSIDE, IN_ROOM], paintOf(BRICK_RED, 'base'))

describe('decoding finish regions that repeat an id', () => {
  it('keeps the first id and gives the repeat a free one and the finish, in list order', () => {
    const read = projectRead(fileWith([OUTSIDE, BELT, IN_ROOM], paintOf(BRICK_RED, 'base')))

    expect(read.finishRegions).toEqual([OUTSIDE, BELT, { ...IN_ROOM, id: 'base-2' }])
    expect(read.paint).toStrictEqual(paintOf(BRICK_RED, 'base', 'base-2'))
  })

  it('gives each of three regions with one id an id and a finish of its own', () => {
    const read = projectRead(fileWith([OUTSIDE, IN_ROOM, THIRD], paintOf(BRICK_RED, 'base')))

    expect(read.finishRegions).toEqual([
      OUTSIDE,
      { ...IN_ROOM, id: 'base-2' },
      { ...THIRD, id: 'base-3' },
    ])
    expect(read.paint).toStrictEqual(paintOf(BRICK_RED, 'base', 'base-2', 'base-3'))
  })

  it('gives the repeat of a bare region no finish', () => {
    const read = projectRead(fileWith([OUTSIDE, IN_ROOM]))

    expect(idsOf(read)).toEqual(['base', 'base-2'])
    expect(read.paint).toBeUndefined()
  })

  it('passes over the id that a later region has, and leaves that region its finish', () => {
    const later = storedRegion('base-2', exteriorScope(SHARED_FLOOR_ID))
    const paint = { ...paintOf(BRICK_RED, 'base'), ...paintOf(SAGE, 'base-2') }

    const read = projectRead(fileWith([OUTSIDE, IN_ROOM, later], paint))

    expect(read.finishRegions).toEqual([OUTSIDE, { ...IN_ROOM, id: 'base-3' }, later])
    expect(read.paint).toStrictEqual({ ...paint, ...paintOf(BRICK_RED, 'base-3') })
  })

  it('passes over the id that a later region has when that region has no finish', () => {
    const later = storedRegion('base-2', exteriorScope(SHARED_FLOOR_ID))

    const read = projectRead(fileWith([OUTSIDE, IN_ROOM, later], paintOf(BRICK_RED, 'base')))

    expect(read.finishRegions).toEqual([OUTSIDE, { ...IN_ROOM, id: 'base-3' }, later])
    expect(read.paint).toStrictEqual(paintOf(BRICK_RED, 'base', 'base-3'))
  })

  it('passes over the id that the finish of a removed region has', () => {
    const paint = { ...paintOf(BRICK_RED, 'base'), ...paintOf(SAGE, 'base-2') }

    const read = projectRead(fileWith([OUTSIDE, IN_ROOM], paint))

    expect(idsOf(read)).toEqual(['base', 'base-3'])
    expect(read.paint).toStrictEqual({ ...paint, ...paintOf(BRICK_RED, 'base-3') })
  })

  it('gives every region an id of its own when the id of their floor repeats too', () => {
    const upper = withRoomWalls(upperStory(), 'copied')

    const read = projectRead({
      ...PAINTED_REPEAT,
      floors: [...PAINTED_REPEAT.floors, upper],
    })

    const [ground, above] = read.floors.map(({ id }) => id)
    const [parlor, copy] = (read.roomRecords ?? []).map(({ id }) => id)
    expect(read.finishRegions?.map(({ name, scope }) => ({ name, scope }))).toEqual([
      { name: 'Water table', scope: exteriorScope(ground ?? '') },
      { name: 'Water table', scope: exteriorScope(above ?? '') },
      { name: 'Dado', scope: roomScope(parlor ?? '') },
      { name: 'Dado', scope: roomScope(copy ?? '') },
    ])
    expect(idsOf(read)[0]).toBe('base')
    expect(new Set(idsOf(read)).size).toBe(4)
    expect(read.paint).toStrictEqual(paintOf(BRICK_RED, ...idsOf(read)))
  })

  // A file that is opened and not saved is repaired again at the next open.
  it('gives the same ids at each read of the same bytes', () => {
    const reads = [projectRead(PAINTED_REPEAT), projectRead(PAINTED_REPEAT)]

    expect(reads.map(idsOf)).toEqual([
      ['base', 'base-2'],
      ['base', 'base-2'],
    ])
  })

  it('reads the saved project again with nothing changed', () => {
    const read = projectRead(PAINTED_REPEAT)

    const again = savedAndReadAgain(read, PAINTED_REPEAT).project

    expect(idsOf(again)).toEqual(['base', 'base-2'])
    expect({ ...again, meta: read.meta }).toEqual(read)
  })

  it('reads regions with ids of their own as they are stored', () => {
    const paint = paintOf(BRICK_RED, 'base', 'belt')
    const stored = fileWith([OUTSIDE, BELT, { ...IN_ROOM, id: 'dado' }], paint)

    const read = projectRead(stored)

    expect(read.finishRegions).toStrictEqual(stored.finishRegions)
    expect(read.paint).toStrictEqual(paint)
  })
})

describe('removing an area of a file that repeated its id', () => {
  it.each([
    ['base', { ...IN_ROOM, id: 'base-2' }],
    ['base-2', OUTSIDE],
  ])('removes area %s alone, and the other keeps its finish', (removed, left) => {
    const project = projectRead(PAINTED_REPEAT)

    dispatcherFor(project).dispatch(removeFinishRegion(removed))

    expect(project.finishRegions).toEqual([left])
    expect(project.paint).toEqual(paintOf(BRICK_RED, left.id))
  })
})

describe('removing a floor of a file whose two floors each had a region of one id', () => {
  const above = storedRegion('base', exteriorScope(UPPER_ID))
  const stored: Project = {
    ...projectWithFloors(groundStory(), { ...upperStory(), id: UPPER_ID }),
    finishRegions: [OUTSIDE, above],
    paint: paintOf(BRICK_RED, 'base'),
  }

  it.each([
    ['upper', UPPER_ID, OUTSIDE],
    ['ground', SHARED_FLOOR_ID, { ...above, id: 'base-2' }],
  ])('leaves the other its finish when the %s floor goes', (_floor, floorId, left) => {
    const project = projectRead(stored)

    dispatcherFor(project).dispatch(removeFloor(floorId))

    expect(project.finishRegions).toEqual([left])
    expect(project.paint).toEqual(paintOf(BRICK_RED, left.id))
  })
})
