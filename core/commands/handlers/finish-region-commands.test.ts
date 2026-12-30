import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import {
  addFinishRegion,
  finishRegionsOfRoom,
  finishRegionsOfStoryExterior,
  removeFinishRegion,
  reorderFinishRegion,
  updateFinishRegion,
  type NewFinishRegion,
} from '../../index'
import { solidTreatment, type SurfaceTreatment } from '../../model/paint'
import type { Project } from '../../model/types'
import {
  exteriorScope,
  regionKey,
  roomScope,
  storedRegion,
  wainscotParts,
} from '../testing/finish-region-fixture'
import {
  LEFT_POINT,
  leftRoomSession,
  RIGHT_POINT,
  roomNodeAt,
  twoRoomProject,
} from '../testing/room-finish-fixtures'
import { dispatcherFor, GROUND_FLOOR_ID, UPPER_FLOOR_ID } from '../testing/room-record-fixtures'
import { assignSurfaceTreatment } from './paint-commands'

const SAGE = solidTreatment(colorFromHex('#9aa583'), 'satin')

function inLeftRoom(project: Project, id = 'wainscot'): NewFinishRegion {
  const room = roomNodeAt(project, LEFT_POINT)
  return { id, parts: wainscotParts(), target: { kind: 'room', room } }
}

function session(project: Project = twoRoomProject()) {
  const dispatcher = dispatcherFor(project)
  const add = (treatment?: SurfaceTreatment) =>
    dispatcher.dispatch(addFinishRegion(inLeftRoom(project), treatment))
  return { project, dispatcher, add }
}

describe('addFinishRegion', () => {
  it('stores the record of a room that has none with the region, in one undo step', () => {
    const { project, dispatcher, add } = session()
    const before = structuredClone(project)

    add()

    const [record, ...others] = project.roomRecords ?? []
    expect(others).toEqual([])
    expect(roomNodeAt(project, LEFT_POINT).recordId).toBe(record?.id)
    expect(roomNodeAt(project, RIGHT_POINT).recordId).toBeUndefined()
    const scope = roomScope(record?.id ?? '')
    expect(project.finishRegions).toEqual([{ id: 'wainscot', scope, parts: wainscotParts() }])
    expect(project.paint).toBeUndefined()

    dispatcher.undo()

    expect(project).toEqual(before)
    expect(dispatcher.canUndo()).toBe(false)
  })

  it('stores the treatment it is given under the key of the region, in the same step', () => {
    const { project, dispatcher, add } = session()
    const before = structuredClone(project)

    add(SAGE)

    expect(project.paint).toEqual({ [regionKey('wainscot')]: SAGE })
    dispatcher.undo()
    expect(project).toEqual(before)
  })

  it('uses the record of a room that has one', () => {
    const first = leftRoomSession()
    first.finish(SAGE)
    const records = structuredClone(first.project.roomRecords ?? [])
    const { project, add } = session(first.project)

    add()

    expect(project.roomRecords).toEqual(records)
    expect(finishRegionsOfRoom(project, records[0]?.id ?? '')).toHaveLength(1)
  })

  it('stores a region of the outside of a story under its name, with no room record', () => {
    const { project, dispatcher } = session()
    const target = { kind: 'story-exterior', floorId: GROUND_FLOOR_ID } as const
    const base = { id: 'base', name: 'Brick base', parts: wainscotParts() }

    dispatcher.dispatch(addFinishRegion({ ...base, target }))

    expect(project.finishRegions).toEqual([{ ...base, scope: exteriorScope(GROUND_FLOOR_ID) }])
    expect(project.roomRecords ?? []).toEqual([])
  })

  it('puts a new region at the end of the list, so that it lies over the earlier ones', () => {
    const { project, dispatcher } = session()

    dispatcher.dispatch(addFinishRegion(inLeftRoom(project, 'wainscot')))
    dispatcher.dispatch(addFinishRegion(inLeftRoom(project, 'frieze')))

    expect(project.finishRegions?.map(({ id }) => id)).toEqual(['wainscot', 'frieze'])
  })

  it('stores no name for a name with no text', () => {
    const { project, dispatcher } = session()

    dispatcher.dispatch(addFinishRegion({ ...inLeftRoom(project), name: '  ' }))

    expect(project.finishRegions).toHaveLength(1)
    expect(project.finishRegions?.[0]).not.toHaveProperty('name')
  })

  it('changes nothing for a room that the story does not have', () => {
    const { project, dispatcher } = session()
    const room = { id: 'no-such-room', floorId: GROUND_FLOOR_ID }
    const region = { ...inLeftRoom(project), target: { kind: 'room' as const, room } }

    const outcome = dispatcher.dispatch(addFinishRegion(region, SAGE))

    expect(outcome).toEqual({ status: 'unchanged' })
  })
})

describe('updateFinishRegion', () => {
  const stripe = () => [{ ...wainscotParts()[0]!, top: { from: 'bottom' as const, mm: 1200 } }]

  it('replaces the parts and keeps the id, the scope, and the paint entry', () => {
    const { project, dispatcher, add } = session()
    add(SAGE)
    const [added] = structuredClone(project.finishRegions ?? [])

    dispatcher.dispatch(updateFinishRegion('wainscot', { parts: stripe() }))

    expect(project.finishRegions).toEqual([{ ...added, parts: stripe() }])
    expect(project.paint).toEqual({ [regionKey('wainscot')]: SAGE })
  })

  it('leaves every other region as it was', () => {
    const { project, dispatcher } = session(mixedScopes())

    dispatcher.dispatch(updateFinishRegion('parlor-1', { parts: stripe() }))

    const [first, ground, , ...others] = mixedScopes().finishRegions ?? []
    const changed = { ...storedRegion('parlor-1', roomScope('parlor')), parts: stripe() }
    expect(project.finishRegions).toEqual([first, ground, changed, ...others])
  })

  it('gives a region a name, keeps it while the parts change, and drops it for no text', () => {
    const { project, dispatcher, add } = session()
    add()
    const name = () => project.finishRegions?.[0]?.name

    dispatcher.dispatch(updateFinishRegion('wainscot', { name: 'Dado' }))
    dispatcher.dispatch(updateFinishRegion('wainscot', { parts: stripe() }))
    expect(name()).toBe('Dado')

    dispatcher.dispatch(updateFinishRegion('wainscot', { name: '' }))
    expect(project.finishRegions?.[0]).not.toHaveProperty('name')
    expect(project.finishRegions?.[0]?.parts).toEqual(stripe())
  })

  it('changes nothing for an id that no region has', () => {
    const { dispatcher, add } = session()
    add()

    const outcome = dispatcher.dispatch(updateFinishRegion('frieze', { name: 'Dado' }))

    expect(outcome).toEqual({ status: 'unchanged' })
  })
})

describe('removeFinishRegion', () => {
  it('takes the list out of the document with the last region', () => {
    const { project, dispatcher, add } = session()
    add()

    dispatcher.dispatch(removeFinishRegion('wainscot'))

    expect(project).not.toHaveProperty('finishRegions')
  })
})

/** Regions of two rooms and of the outside of two stories, mixed in one list. */
function mixedScopes(): Project {
  const parlor = roomScope('parlor')
  const hall = roomScope('hall')
  const ground = exteriorScope(GROUND_FLOOR_ID)
  const finishRegions = [
    storedRegion('parlor-0', parlor),
    storedRegion('ground-0', ground),
    storedRegion('parlor-1', parlor),
    storedRegion('hall-0', hall),
    storedRegion('parlor-2', parlor),
    storedRegion('upper-0', exteriorScope(UPPER_FLOOR_ID)),
    storedRegion('ground-1', ground),
    storedRegion('hall-1', hall),
  ]
  return { ...twoRoomProject(), finishRegions }
}

function orderByScope(project: Project): string[][] {
  return [
    finishRegionsOfRoom(project, 'parlor'),
    finishRegionsOfRoom(project, 'hall'),
    finishRegionsOfStoryExterior(project, GROUND_FLOOR_ID),
    finishRegionsOfStoryExterior(project, UPPER_FLOOR_ID),
  ].map((regions) => regions.map(({ id }) => id))
}

const PARLOR = ['parlor-0', 'parlor-1', 'parlor-2']
const HALL = ['hall-0', 'hall-1']
const GROUND = ['ground-0', 'ground-1']
const UPPER = ['upper-0']

describe('reorderFinishRegion', () => {
  it.each([
    ['parlor-2', 0, ['parlor-2', 'parlor-0', 'parlor-1']],
    ['parlor-0', 2, ['parlor-1', 'parlor-2', 'parlor-0']],
    ['parlor-0', 1, ['parlor-1', 'parlor-0', 'parlor-2']],
    ['parlor-2', -1, ['parlor-2', 'parlor-0', 'parlor-1']],
    ['parlor-0', 9, ['parlor-1', 'parlor-2', 'parlor-0']],
  ])('moves %s to place %i among the regions of its room only', (id, index, expected) => {
    const { project, dispatcher } = session(mixedScopes())
    const before = structuredClone(project)

    dispatcher.dispatch(reorderFinishRegion(id, index))

    expect(orderByScope(project)).toEqual([expected, HALL, GROUND, UPPER])
    dispatcher.undo()
    expect(project).toEqual(before)
  })

  it('moves a region among those of the outside of its story only', () => {
    const { project, dispatcher } = session(mixedScopes())

    dispatcher.dispatch(reorderFinishRegion('ground-1', 0))

    expect(orderByScope(project)).toEqual([PARLOR, HALL, ['ground-1', 'ground-0'], UPPER])
  })

  it.each([
    ['the place it stands in', 'parlor-1'],
    ['an id that no region has', 'frieze'],
  ])('changes nothing for %s', (_case, id) => {
    const { dispatcher } = session(mixedScopes())

    expect(dispatcher.dispatch(reorderFinishRegion(id, 1))).toEqual({ status: 'unchanged' })
  })
})

describe('paint assigned to a region', () => {
  const assign = assignSurfaceTreatment(
    { kind: 'finish-region', regionId: 'wainscot', scope: 'room' },
    SAGE,
  )

  it('changes nothing after the add is undone, and the add can be redone', () => {
    const { project, dispatcher, add } = session()
    add()
    dispatcher.undo()

    expect(dispatcher.dispatch(assign)).toEqual({ status: 'unchanged' })
    expect(project.paint).toBeUndefined()
    expect(dispatcher.canRedo()).toBe(true)
  })

  it('is stored on a region that is there beside another one', () => {
    const { project, dispatcher, add } = session()
    add()
    dispatcher.dispatch(addFinishRegion(inLeftRoom(project, 'frieze')))

    dispatcher.dispatch(assign)

    expect(project.paint).toEqual({ [regionKey('wainscot')]: SAGE })
  })

  it('changes nothing after the region is removed', () => {
    const { project, dispatcher, add } = session()
    add(SAGE)
    dispatcher.dispatch(removeFinishRegion('wainscot'))
    const before = structuredClone(project)

    expect(dispatcher.dispatch(assign)).toEqual({ status: 'unchanged' })
    expect(project).toEqual(before)
  })
})
