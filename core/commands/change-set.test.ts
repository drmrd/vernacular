import { describe, expect, expectTypeOf, it } from 'vitest'
import {
  NO_CHANGES,
  isEmptyChangeSet,
  partChanged,
  reverseChangeSet,
  type ChangeSet,
  type ProjectPart,
} from './change-set'

const ALL_PARTS: readonly ProjectPart[] = [
  'meta',
  'roomRecords',
  'finishRegions',
  'palettes',
  'paint',
  'site',
  'environmentScenes',
  'openingLight',
  'extensions',
]

const FULL: ChangeSet = {
  created: [{ kind: 'wall', id: 'created-wall' }],
  changed: [{ kind: 'wall', id: 'changed-wall' }],
  removed: [{ kind: 'stair', id: 'removed-stair' }],
  floors: { created: ['new-floor'], changed: ['moved-floor'], removed: ['old-floor'] },
  parts: ['meta', 'bays'],
}

describe('the parts of a change set', () => {
  it('are text, and a reader of a project asks for a part by a name that is checked', () => {
    expectTypeOf<ChangeSet['parts']>().toEqualTypeOf<readonly string[]>()
    const changes: ChangeSet = { ...NO_CHANGES, parts: ['site'] }

    expect(partChanged(changes, 'site')).toBe(true)
    // @ts-expect-error The floors of a project are listed by id, not as a part.
    expect(partChanged(changes, 'floors')).toBe(false)
    // @ts-expect-error A misspelled name is no part of a project.
    expect(partChanged(changes, 'sit')).toBe(false)
  })

  it.each(ALL_PARTS)('answer true for %s only when the change set lists it', (part) => {
    const others = ALL_PARTS.filter((name) => name !== part)

    expect(partChanged({ ...NO_CHANGES, parts: [part] }, part)).toBe(true)
    expect(partChanged({ ...NO_CHANGES, parts: others }, part)).toBe(false)
    expect(partChanged(NO_CHANGES, part)).toBe(false)
  })
})

describe('reverseChangeSet', () => {
  it('swaps the created and removed elements and floors and keeps the changed ones and the parts', () => {
    expect(reverseChangeSet(FULL)).toEqual({
      created: [{ kind: 'stair', id: 'removed-stair' }],
      changed: [{ kind: 'wall', id: 'changed-wall' }],
      removed: [{ kind: 'wall', id: 'created-wall' }],
      floors: { created: ['old-floor'], changed: ['moved-floor'], removed: ['new-floor'] },
      parts: ['meta', 'bays'],
    })
  })

  it('gives the change set back when it is applied twice', () => {
    expect(reverseChangeSet(reverseChangeSet(FULL))).toEqual(FULL)
  })

  it('leaves a change set with no entries empty', () => {
    expect(reverseChangeSet(NO_CHANGES)).toEqual(NO_CHANGES)
  })
})

describe('isEmptyChangeSet', () => {
  it('is true for a change set with no entries', () => {
    expect(isEmptyChangeSet(NO_CHANGES)).toBe(true)
    expect(isEmptyChangeSet({ ...NO_CHANGES, floors: { ...NO_CHANGES.floors } })).toBe(true)
  })

  const ENTRY = { kind: 'wall', id: 'wall-1' }
  const ONE_ENTRY: [string, ChangeSet][] = [
    ['an element created', { ...NO_CHANGES, created: [ENTRY] }],
    ['an element changed', { ...NO_CHANGES, changed: [ENTRY] }],
    ['an element removed', { ...NO_CHANGES, removed: [ENTRY] }],
    ['a floor created', { ...NO_CHANGES, floors: { ...NO_CHANGES.floors, created: ['f'] } }],
    ['a floor changed', { ...NO_CHANGES, floors: { ...NO_CHANGES.floors, changed: ['f'] } }],
    ['a floor removed', { ...NO_CHANGES, floors: { ...NO_CHANGES.floors, removed: ['f'] } }],
    ['a part', { ...NO_CHANGES, parts: ['meta'] }],
  ]

  it.each(ONE_ENTRY)('is false for a change set with only %s', (_entry, changes) => {
    expect(isEmptyChangeSet(changes)).toBe(false)
  })
})
