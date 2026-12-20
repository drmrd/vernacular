import { describe, expect, expectTypeOf, it } from 'vitest'
import type { DocumentPatch } from './document-patch'
import { captureInverse, recordAssignments } from './inverse-capture'

describe('captureInverse', () => {
  it('reverts a reassigned top-level property', () => {
    const root = { name: 'before', count: 1 }
    const { state, inverse } = captureInverse(root)

    state.name = 'after'
    expect(root.name).toBe('after')

    inverse.revert()
    expect(root.name).toBe('before')
    expect(root.count).toBe(1)
  })

  it('reverts an immutable slice replacement to the prior reference', () => {
    const root: { items: number[] } = { items: [1, 2] }
    const original = root.items
    const { state, inverse } = captureInverse(root)

    state.items = [...state.items, 3]
    expect(root.items).toEqual([1, 2, 3])

    inverse.revert()
    expect(root.items).toBe(original)
  })

  it('records only the first value when a property changes more than once', () => {
    const root = { value: 'a' }
    const { state, inverse } = captureInverse(root)

    state.value = 'b'
    state.value = 'c'

    inverse.revert()
    expect(root.value).toBe('a')
  })

  it('deletes a property that did not exist before the command', () => {
    const root: { a: number; b?: number } = { a: 1 }
    const { state, inverse } = captureInverse(root)

    state.b = 2
    expect(root.b).toBe(2)

    inverse.revert()
    expect('b' in root).toBe(false)
  })
})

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
