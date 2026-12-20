import type { ElementRef } from '../elements/element-ref'

/** A top-level part of a project that holds no floors and no elements. */
export type ProjectPart =
  | 'meta'
  | 'roomRecords'
  | 'palettes'
  | 'paint'
  | 'site'
  | 'environmentScenes'
  | 'openingLight'
  | 'extensions'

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
  /** A floor is `changed` when a field of its own changed, such as its name or its elevation. */
  readonly floors: IdChanges
  readonly parts: readonly ProjectPart[]
}

export const NO_CHANGES: ChangeSet = {
  created: [],
  changed: [],
  removed: [],
  floors: { created: [], changed: [], removed: [] },
  parts: [],
}
