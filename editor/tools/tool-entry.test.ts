// editor/tools/tool-entry.test.ts
import { describe, expect, it } from 'vitest'
import { createToolRegistry, type ToolEntry } from './tool-entry'

function entry(id: string): ToolEntry {
  return { id, label: id.toUpperCase(), cursor: 'default' }
}

describe('createToolRegistry', () => {
  it('lists the tools in the order given and finds each by its id', () => {
    const a = entry('a')
    const b = entry('b')

    const registry = createToolRegistry([a, b])

    expect(registry.tools).toEqual([a, b])
    expect(registry.tool('b')).toBe(b)
    expect(registry.tool('missing')).toBeUndefined()
  })

  it('throws when two tools share an id', () => {
    expect(() => createToolRegistry([entry('a'), entry('a')])).toThrow(
      'Tool "a" is registered twice',
    )
  })
})
