import { describe, it, expect } from 'vitest'
import { InvalidLengthError } from '../../index'
import type { Project, RoomRecord } from '../../model/types'
import type { ProjectCommand } from '../project-command-map'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'
import {
  GROUND_FLOOR_ID,
  NEW_RECORD_ID,
  newRecordTarget,
  onlyRoomOn,
  twoLoopsWithoutRecords,
  twoLoopsWithRecordHolding,
} from '../testing/room-record-fixtures'
import {
  registerRoomCommands,
  roomTarget,
  setRoomCeilingHeight,
  setRoomPeriod,
  setRoomPurpose,
  setRoomStyle,
  setRoomSubPurpose,
  type RoomTarget,
} from './room-commands'

const CEILING_HEIGHT_MM = 2700

function roomCommandDispatcherFor(project: Project): Dispatcher<Project, ProjectCommandMap> {
  const registry = new CommandRegistry<Project, ProjectCommandMap>()
  registerRoomCommands(registry)
  return new Dispatcher(project, registry)
}

function onlyRecord(project: Project): RoomRecord | undefined {
  return project.roomRecords?.[0]
}

const FIELD_COMMANDS: readonly {
  readonly field: keyof RoomRecord
  readonly value: unknown
  readonly command: (target: RoomTarget) => ProjectCommand
}[] = [
  { field: 'purpose', value: 'kitchen', command: (target) => setRoomPurpose(target, 'kitchen') },
  {
    field: 'subPurpose',
    value: 'Silver',
    command: (target) => setRoomSubPurpose(target, 'Silver'),
  },
  { field: 'periodOverride', value: 'edwardian', command: (t) => setRoomPeriod(t, 'edwardian') },
  {
    field: 'styleOverride',
    value: { styleId: 'italianate', vernacular: true },
    command: (target) => setRoomStyle(target, { styleId: 'italianate', vernacular: true }),
  },
  {
    field: 'ceilingHeight',
    value: CEILING_HEIGHT_MM,
    command: (target) => setRoomCeilingHeight(target, CEILING_HEIGHT_MM),
  },
]

describe('the room field commands', () => {
  it.each(FIELD_COMMANDS)(
    'create a record with $field set for a room that has none, and drop it on undo',
    ({ field, value, command }) => {
      const project = twoLoopsWithoutRecords()
      const dispatcher = roomCommandDispatcherFor(project)

      dispatcher.dispatch(command(newRecordTarget(project)))
      expect(onlyRecord(project)).toMatchObject({ id: NEW_RECORD_ID, [field]: value })

      dispatcher.undo()
      expect(project.roomRecords ?? []).toEqual([])
    },
  )

  it('keep the name of the record when they set a field beside it', () => {
    const project = twoLoopsWithRecordHolding({ name: 'Kitchen' })
    const target = roomTarget(onlyRoomOn(project, GROUND_FLOOR_ID))

    roomCommandDispatcherFor(project).dispatch(setRoomPurpose(target, 'kitchen'))

    expect(onlyRecord(project)).toMatchObject({ name: 'Kitchen', purpose: 'kitchen' })
  })
})

describe('setRoomCeilingHeight', () => {
  it('removes the record when the height is the last field and it is cleared', () => {
    const project = twoLoopsWithRecordHolding({ ceilingHeight: CEILING_HEIGHT_MM })
    const target = roomTarget(onlyRoomOn(project, GROUND_FLOOR_ID))

    roomCommandDispatcherFor(project).dispatch(setRoomCeilingHeight(target, undefined))

    expect(project.roomRecords ?? []).toEqual([])
  })

  it('rejects a non-positive height and leaves the record as it was', () => {
    for (const rejected of [0, -100]) {
      const project = twoLoopsWithRecordHolding({ ceilingHeight: CEILING_HEIGHT_MM })
      const target = roomTarget(onlyRoomOn(project, GROUND_FLOOR_ID))
      let thrown: unknown

      expect(() => {
        try {
          roomCommandDispatcherFor(project).dispatch(setRoomCeilingHeight(target, rejected))
        } catch (error) {
          thrown = error
          throw error
        }
      }).toThrow(/rolled back/)

      expect((thrown as Error).cause).toBeInstanceOf(InvalidLengthError)
      expect(onlyRecord(project)?.ceilingHeight).toBe(CEILING_HEIGHT_MM)
    }
  })
})
