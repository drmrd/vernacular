import type { ElementRef } from '../elements/element-ref'
import type { Project } from '../model/types'

/** The names of the top-level parts of a project that hold no floors and no elements. */
export type ProjectPart = Exclude<keyof Project, 'floors' | 'stairs' | 'chimneys'>

export interface IdChanges {
  readonly created: readonly string[]
  readonly changed: readonly string[]
  readonly removed: readonly string[]
}

/** The stored things that a change created, changed, or removed. A derived thing has no entry. */
export interface ChangeSet {
  readonly created: readonly ElementRef[]
  readonly changed: readonly ElementRef[]
  readonly removed: readonly ElementRef[]
  /** A floor is `changed` when a field of its own or its place among the floors changed. */
  readonly floors: IdChanges
  /** The other top-level keys whose content changed, as text, so that they fit any document. */
  readonly parts: readonly string[]
}

export const NO_CHANGES: ChangeSet = {
  created: [],
  changed: [],
  removed: [],
  floors: { created: [], changed: [], removed: [] },
  parts: [],
}

export function isEmptyChangeSet({ created, changed, removed, floors, parts }: ChangeSet): boolean {
  const lists = [created, changed, removed, floors.created, floors.changed, floors.removed, parts]
  return lists.every((list) => list.length === 0)
}

/** The change set of the change back: what was created is removed, and what was removed is created. */
export function reverseChangeSet(changes: ChangeSet): ChangeSet {
  return {
    ...changes,
    created: changes.removed,
    removed: changes.created,
    floors: {
      ...changes.floors,
      created: changes.floors.removed,
      removed: changes.floors.created,
    },
  }
}

/** Whether the change set lists the part. Ask through this, so that the name is checked. */
export function partChanged(changes: ChangeSet, part: ProjectPart): boolean {
  return changes.parts.includes(part)
}
