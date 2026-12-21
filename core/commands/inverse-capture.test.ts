import { describe, expect, expectTypeOf, it } from 'vitest'
import type { DocumentPatch } from './document-patch'
import { recordAssignments } from './inverse-capture'

describe('recordAssignments', () => {
  it('gives the value before and after of each key that was assigned', () => {
    const walls = ['north']
    const root = { name: 'Parlor', walls, floors: 1 }
    const recording = recordAssignments(root)

    recording.state.name = 'Library'
    recording.state.walls = [...walls, 'south']

    expect(root).toEqual({ name: 'Library', walls: ['north', 'south'], floors: 1 })
    expect(recording.patch()).toEqual([
      {
        key: 'name',
        before: { present: true, value: 'Parlor' },
        after: { present: true, value: 'Library' },
      },
      {
        key: 'walls',
        before: { present: true, value: ['north'] },
        after: { present: true, value: ['north', 'south'] },
      },
    ])
  })

  it('holds the values themselves and no copies', () => {
    const before = ['north']
    const after = ['south']
    const root = { walls: before }
    const recording = recordAssignments(root)

    recording.state.walls = after

    const [change] = recording.patch()
    expect(change?.before.present && change.before.value).toBe(before)
    expect(change?.after.present && change.after.value).toBe(after)
  })

  it('marks a key that was absent before or is absent after', () => {
    const root: { site?: string; paint?: string } = { site: 'Corner lot' }
    const recording = recordAssignments(root)

    recording.state.paint = 'sage'
    delete recording.state.site

    expect(recording.patch()).toEqual([
      { key: 'paint', before: { present: false }, after: { present: true, value: 'sage' } },
      { key: 'site', before: { present: true, value: 'Corner lot' }, after: { present: false } },
    ])
  })

  it('keeps the first value before and the last value after of a key assigned twice', () => {
    const root = { name: 'Parlor' }
    const recording = recordAssignments(root)

    recording.state.name = 'Library'
    recording.state.name = 'Study'

    expect(recording.patch()).toEqual([
      {
        key: 'name',
        before: { present: true, value: 'Parlor' },
        after: { present: true, value: 'Study' },
      },
    ])
  })

  it('leaves out a key that ends as it began', () => {
    const root: { name: string; paint?: string } = { name: 'Parlor' }
    const recording = recordAssignments(root)

    recording.state.name = 'Library'
    recording.state.name = 'Parlor'
    recording.state.paint = 'sage'
    delete recording.state.paint

    expect(recording.patch()).toEqual([])
  })

  it('gives a patch that a later assignment does not change', () => {
    const root = { name: 'Parlor' }
    const recording = recordAssignments(root)
    recording.state.name = 'Library'
    const patch = recording.patch()

    root.name = 'Study'

    expect(patch).toEqual([
      {
        key: 'name',
        before: { present: true, value: 'Parlor' },
        after: { present: true, value: 'Library' },
      },
    ])
    expectTypeOf(recording.patch).returns.toEqualTypeOf<DocumentPatch>()
  })
})
