// editor/elements/element-editor.test.ts
import { describe, expect, it } from 'vitest'
import { createElementEditorRegistry } from './element-editor'
import { testElementEditor } from './element-editor-test-support'

describe('createElementEditorRegistry', () => {
  it('lists the editors in the order given and finds each by its kind', () => {
    const a = testElementEditor({ kind: 'a' })
    const b = testElementEditor({ kind: 'b' })

    const registry = createElementEditorRegistry([a, b])

    expect(registry.editors).toEqual([a, b])
    expect(registry.editor('a')).toBe(a)
    expect(registry.editor('b')).toBe(b)
  })

  it('gives undefined for a kind with no editor', () => {
    const registry = createElementEditorRegistry([testElementEditor({ kind: 'a' })])

    expect(registry.editor('missing')).toBeUndefined()
  })

  it('throws when two editors share a kind', () => {
    expect(() =>
      createElementEditorRegistry([
        testElementEditor({ kind: 'a' }),
        testElementEditor({ kind: 'a' }),
      ]),
    ).toThrow('Element editor "a" is registered twice')
  })

  it('holds no editors and throws nothing when it is empty', () => {
    const registry = createElementEditorRegistry([])

    expect(registry.editors).toEqual([])
  })
})
