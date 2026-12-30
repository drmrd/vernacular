import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import { solidTreatment, surfaceKey } from '../../model/paint'
import type { Project } from '../../model/types'
import { exteriorScope, regionKey, roomScope, storedRegion } from '../testing/finish-region-fixture'
import { PARTITION_WALL_ID, twoRoomProject } from '../testing/room-finish-fixtures'
import {
  dispatcherFor,
  GROUND_FLOOR_ID,
  loopFloor,
  recordOfLoopRoom,
  twoLoopsWithoutRecords,
  UPPER_FLOOR_ID,
} from '../testing/room-record-fixtures'
import { removeElements } from './element-commands'
import { assignSurfaceTreatment } from './paint-commands'
import { addFloor, removeFloor, renameProject } from './project-commands'

const SAGE = solidTreatment(colorFromHex('#9aa583'), 'satin')

/** The ids of the regions of a story: one of its room, and one of its outside. */
function regionsOf(floorId: string): string[] {
  return [`${floorId}-room`, `${floorId}-outside`]
}

/** The key of a surface that no story owns. */
const OF_NO_STORY = surfaceKey({ kind: 'chimney', chimneyId: 'stack' })

/** A region with no room record, so it is of no story. */
const ORPHAN = 'orphan'

function paintOf(ids: readonly string[]): Project['paint'] {
  const entries = ids.map((id) => [regionKey(id), SAGE])
  return { ...Object.fromEntries(entries), [OF_NO_STORY]: SAGE }
}

/** Two stories, each with a painted region of its room and of its outside, and an orphan. */
function regionsOnBothStories(): Project {
  const floorIds = [GROUND_FLOOR_ID, UPPER_FLOOR_ID]
  const records = floorIds.map((floorId) => ({
    ...recordOfLoopRoom(loopFloor(floorId)),
    id: `record-${floorId}`,
  }))
  const finishRegions = floorIds.flatMap((floorId) => {
    const [room = '', outside = ''] = regionsOf(floorId)
    return [
      storedRegion(room, roomScope(`record-${floorId}`)),
      storedRegion(outside, exteriorScope(floorId)),
    ]
  })
  finishRegions.push(storedRegion(ORPHAN, roomScope('removed-room')))
  const paint = paintOf(finishRegions.map(({ id }) => id))
  return { ...twoLoopsWithoutRecords(), roomRecords: records, finishRegions, paint }
}

describe('removing a story', () => {
  it.each([
    [GROUND_FLOOR_ID, UPPER_FLOOR_ID],
    [UPPER_FLOOR_ID, GROUND_FLOOR_ID],
  ])('removes the regions of story %s and their entries in one undo step', (removed, kept) => {
    const project = regionsOnBothStories()
    const dispatcher = dispatcherFor(project)
    const records = structuredClone(project.roomRecords)

    dispatcher.dispatch(removeFloor(removed))

    const left = [...regionsOf(kept), ORPHAN]
    expect(project.finishRegions?.map(({ id }) => id)).toEqual(left)
    expect(project.paint).toEqual(paintOf(left))
    expect(project.roomRecords).toEqual(records)

    dispatcher.undo()

    const before = regionsOnBothStories()
    expect(project.finishRegions).toEqual(before.finishRegions)
    expect(project.paint).toEqual(before.paint)
  })

  it('keeps the list of regions as it is when the story has none', () => {
    const finishRegions = [storedRegion('base', exteriorScope(GROUND_FLOOR_ID))]
    const project: Project = { ...twoRoomProject(), finishRegions }

    dispatcherFor(project).dispatch(removeFloor(UPPER_FLOOR_ID))

    expect(project.finishRegions).toBe(finishRegions)
  })
})

describe('commands that have nothing to do with finish regions', () => {
  it.each([
    ['adding a story', addFloor('Attic')],
    ['renaming the project', renameProject('Another name')],
    ['painting a floor', assignSurfaceTreatment({ kind: 'floor', floorId: UPPER_FLOOR_ID }, SAGE)],
  ])('keep the list of regions the same object: %s', (_name, command) => {
    const project = regionsOnBothStories()
    const list = project.finishRegions

    dispatcherFor(project).dispatch(command)

    expect(project.finishRegions).toBe(list)
    expect(list).toEqual(regionsOnBothStories().finishRegions)
  })

  it('delete a wall that a span names and leave the regions and their entries', () => {
    const wall = { wallId: PARTITION_WALL_ID, side: 'left' as const }
    const stripe = storedRegion('stripe', exteriorScope(GROUND_FLOOR_ID))
    const bottom = { from: 'bottom' as const, mm: 0 }
    const top = { from: 'bottom' as const, mm: 900 }
    const run = { kind: 'faces' as const, spans: [wall] }
    const finishRegions = [{ ...stripe, parts: [{ kind: 'band' as const, run, bottom, top }] }]
    const paint = { [regionKey('stripe')]: SAGE }
    const project: Project = { ...twoRoomProject(), finishRegions, paint }

    dispatcherFor(project).dispatch(removeElements([{ kind: 'wall', id: PARTITION_WALL_ID }]))

    expect(project.finishRegions).toBe(finishRegions)
    expect(project.paint).toBe(paint)
  })
})
