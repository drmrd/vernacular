// A change set as sorted text, for tests that compare lists whose order carries no meaning.

import { elementKey } from '../../elements/element-ref'
import type { ChangeSet } from '../change-set'

/** The seven lists of a change set. Elements are `kind:id` keys, floors are ids. */
export interface ListedChanges {
  created: string[]
  changed: string[]
  removed: string[]
  floorsCreated: string[]
  floorsChanged: string[]
  floorsRemoved: string[]
  parts: string[]
}

const NOTHING: ListedChanges = {
  created: [],
  changed: [],
  removed: [],
  floorsCreated: [],
  floorsChanged: [],
  floorsRemoved: [],
  parts: [],
}

function sorted(items: readonly string[]): string[] {
  return [...items].sort()
}

/** The lists that a test expects, with every other list empty, each one sorted. */
export function listing(expected: Partial<ListedChanges> = {}): ListedChanges {
  const all = { ...NOTHING, ...expected }
  return {
    created: sorted(all.created),
    changed: sorted(all.changed),
    removed: sorted(all.removed),
    floorsCreated: sorted(all.floorsCreated),
    floorsChanged: sorted(all.floorsChanged),
    floorsRemoved: sorted(all.floorsRemoved),
    parts: sorted(all.parts),
  }
}

/** What the change set lists, each list sorted, so that an entry that occurs twice shows twice. */
export function listed(changes: ChangeSet): ListedChanges {
  return listing({
    created: changes.created.map(elementKey),
    changed: changes.changed.map(elementKey),
    removed: changes.removed.map(elementKey),
    floorsCreated: [...changes.floors.created],
    floorsChanged: [...changes.floors.changed],
    floorsRemoved: [...changes.floors.removed],
    parts: [...changes.parts],
  })
}
