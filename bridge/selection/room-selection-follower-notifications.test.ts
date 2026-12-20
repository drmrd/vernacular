import { describe, expect, it } from 'vitest'
import { NO_CHANGES, type ChangeSet } from '../../core/commands/change-set'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { followedRoomWithNewRecord } from './room-selection-follower-test-support'

const NO_FLOORS = NO_CHANGES.floors

interface Case {
  readonly change: string
  readonly working: ChangeSet
}

const CHANGES_THAT_MATTER: readonly Case[] = [
  { change: 'a wall that changed', working: { ...NO_CHANGES, changed: [elementRefOf('wall:w1')] } },
  {
    change: 'a wall that was created',
    working: { ...NO_CHANGES, created: [elementRefOf('wall:w1')] },
  },
  {
    change: 'a wall that was removed',
    working: { ...NO_CHANGES, removed: [elementRefOf('wall:w1')] },
  },
  {
    change: 'a chimney that changed',
    working: { ...NO_CHANGES, changed: [elementRefOf('chimney:c1')] },
  },
  {
    change: 'a floor that was created',
    working: { ...NO_CHANGES, floors: { ...NO_FLOORS, created: ['f1'] } },
  },
  {
    change: 'a floor that changed',
    working: { ...NO_CHANGES, floors: { ...NO_FLOORS, changed: ['f1'] } },
  },
  {
    change: 'a floor that was removed',
    working: { ...NO_CHANGES, floors: { ...NO_FLOORS, removed: ['f1'] } },
  },
  { change: 'the records of rooms', working: { ...NO_CHANGES, parts: ['roomRecords'] } },
]

describe('followSelectedRooms on a change that can move the room', () => {
  it.each(CHANGES_THAT_MATTER)('follows the room to its new id after $change', ({ working }) => {
    const followed = followedRoomWithNewRecord()
    expect(followed.currentId).not.toBe(followed.staleId)

    followed.notify(working)

    expect(followed.selection.getSelectedElements()).toEqual([elementRefOf(followed.currentId)])
  })

  it('follows the room once a later change names a wall, after it ignored one that did not matter', () => {
    const followed = followedRoomWithNewRecord()

    followed.notify({ ...NO_CHANGES, parts: ['meta'] })
    followed.notify({ ...NO_CHANGES, changed: [elementRefOf('wall:w1')] })

    expect(followed.selection.getSelectedElements()).toEqual([elementRefOf(followed.currentId)])
  })
})
