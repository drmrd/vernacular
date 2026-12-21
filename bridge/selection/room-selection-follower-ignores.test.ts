import { describe, expect, it } from 'vitest'
import { NO_CHANGES, type ChangeSet } from '../../core/commands/change-set'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { followedRoomWithNewRecord } from './room-selection-follower-test-support'

interface Case {
  readonly change: string
  readonly working: ChangeSet
}

const CHANGES_THAT_CANNOT_MOVE_A_ROOM: readonly Case[] = [
  { change: 'nothing', working: NO_CHANGES },
  { change: 'the meta of the project', working: { ...NO_CHANGES, parts: ['meta'] } },
  { change: 'the site', working: { ...NO_CHANGES, parts: ['site'] } },
  {
    change: 'the paint and the palettes',
    working: { ...NO_CHANGES, parts: ['paint', 'palettes'] },
  },
]

describe('followSelectedRooms on a change that cannot move a room', () => {
  it.each(CHANGES_THAT_CANNOT_MOVE_A_ROOM)(
    'does not read the session and leaves the selection alone after a change of $change',
    ({ working }) => {
      const followed = followedRoomWithNewRecord()
      const selectedBefore = followed.selection.getSelectedElements()

      followed.notify(working)

      expect(followed.readsSinceLastCall()).toBe(0)
      expect(followed.selection.getSelectedElements()).toBe(selectedBefore)
      expect(selectedBefore).toEqual([elementRefOf(followed.staleId)])
    },
  )

  it('reads only the working change set, whatever the committed one lists', () => {
    const followed = followedRoomWithNewRecord()

    followed.notify(NO_CHANGES, { ...NO_CHANGES, parts: ['roomRecords'] })

    expect(followed.readsSinceLastCall()).toBe(0)
    expect(followed.selection.getSelectedElements()).toEqual([elementRefOf(followed.staleId)])
  })
})
