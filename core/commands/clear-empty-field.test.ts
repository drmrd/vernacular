import { describe, expect, it } from 'vitest'
import type { Project, RoomOverride, RoomRecord } from '../model/types'
import type { CommandOf } from './command'
import {
  roomTarget,
  setRoomCeilingHeight,
  setRoomName,
  setRoomPeriod,
  setRoomPurpose,
  setRoomStyle,
  setRoomSubPurpose,
  type RoomTarget,
} from './handlers/room-commands'
import type { ProjectCommandMap } from './project-command-map'
import {
  dispatcherFor,
  GROUND_FLOOR_ID,
  onlyRoomOn,
  twoLoopsWithRecordHolding,
} from './testing/room-record-fixtures'

interface Clear {
  readonly field: keyof RoomOverride
  readonly held: RoomOverride
  readonly clear: (target: RoomTarget) => CommandOf<ProjectCommandMap>
}

const CLEARS: readonly Clear[] = [
  {
    field: 'purpose',
    held: { purpose: 'kitchen' },
    clear: (target) => setRoomPurpose(target, undefined),
  },
  {
    field: 'subPurpose',
    held: { subPurpose: 'Silver' },
    clear: (target) => setRoomSubPurpose(target, undefined),
  },
  {
    field: 'periodOverride',
    held: { periodOverride: 'edwardian' },
    clear: (target) => setRoomPeriod(target, undefined),
  },
  {
    field: 'styleOverride',
    held: { styleOverride: { styleId: 'italianate', vernacular: true } },
    clear: (target) => setRoomStyle(target, undefined),
  },
  {
    field: 'ceilingHeight',
    held: { ceilingHeight: 2700 },
    clear: (target) => setRoomCeilingHeight(target, undefined),
  },
]

const recordsOf = (project: Project): readonly RoomRecord[] => project.roomRecords ?? []

/** The ground floor room with a record that holds these fields, and a dispatcher over it. */
function roomHolding(fields: RoomOverride) {
  const project = twoLoopsWithRecordHolding(fields)
  const target = roomTarget(onlyRoomOn(project, GROUND_FLOOR_ID))
  return { project, target, dispatcher: dispatcherFor(project) }
}

describe('clearing a field that the record of a room does not hold', () => {
  it.each(CLEARS)('changes nothing, given $field', ({ clear }) => {
    const { project, target, dispatcher } = roomHolding({ name: 'Kitchen' })
    const before = structuredClone(recordsOf(project))

    const outcome = dispatcher.dispatch(clear(target))

    expect(outcome).toEqual({ status: 'unchanged' })
    expect(dispatcher.history()).toHaveLength(0)
    expect(dispatcher.canUndo()).toBe(false)
    expect(recordsOf(project)).toStrictEqual(before)
  })

  it('keeps the rename that was undone ready to redo', () => {
    const { project, target, dispatcher } = roomHolding({ name: 'Kitchen' })
    dispatcher.dispatch(setRoomName(target, 'Larder'))
    dispatcher.undo()

    dispatcher.dispatch(setRoomPurpose(target, undefined))

    expect(dispatcher.canRedo()).toBe(true)
    dispatcher.redo()
    expect(recordsOf(project)[0]?.name).toBe('Larder')
  })
})

describe('clearing a field that has a value', () => {
  it.each(CLEARS)('is one step that undo takes back, given $field', ({ field, held, clear }) => {
    const { project, target, dispatcher } = roomHolding({ name: 'Kitchen', ...held })
    const before = structuredClone(recordsOf(project))

    dispatcher.dispatch(clear(target))

    expect(dispatcher.history()).toHaveLength(1)
    expect(recordsOf(project)[0]).toMatchObject({ name: 'Kitchen' })
    expect(recordsOf(project)[0]?.[field]).toBeUndefined()
    dispatcher.undo()
    expect(recordsOf(project)).toStrictEqual(before)
  })
})

describe('setRoomName with no name on a room that has none', () => {
  it.each(['', '  '])('changes nothing and keeps redo, given %j', (text) => {
    const { project, target, dispatcher } = roomHolding({ purpose: 'kitchen' })
    dispatcher.dispatch(setRoomPurpose(target, 'bathroom'))
    dispatcher.undo()
    const before = structuredClone(recordsOf(project))

    const outcome = dispatcher.dispatch(setRoomName(target, text))

    expect(outcome).toEqual({ status: 'unchanged' })
    expect(dispatcher.history()).toHaveLength(0)
    expect(dispatcher.canRedo()).toBe(true)
    expect(recordsOf(project)).toStrictEqual(before)
  })
})
