import { describe, it, expect } from 'vitest'
import { BUILTIN_TOOLS } from './builtin-tools'
import { createToolRegistry } from './tool-entry'
import { toolLabel } from './tool-label'

describe('toolLabel', () => {
  it('labels the place-furniture tool as Furniture', () => {
    expect(toolLabel(BUILTIN_TOOLS, 'place-furniture')).toBe('Furniture')
  })

  it('preserves the labels for existing tools', () => {
    expect(toolLabel(BUILTIN_TOOLS, 'select')).toBe('Select')
    expect(toolLabel(BUILTIN_TOOLS, 'place-opening')).toBe('Opening')
    expect(toolLabel(BUILTIN_TOOLS, 'draw-wall')).toBe('Wall')
  })

  it('reads the label of a tool registered only in the given registry', () => {
    const registry = createToolRegistry([{ id: 'test-stamp', label: 'Stamp', cursor: 'crosshair' }])

    expect(toolLabel(registry, 'test-stamp')).toBe('Stamp')
  })

  it('returns the id itself for an id that names no tool', () => {
    expect(toolLabel(BUILTIN_TOOLS, 'test-unknown-tool')).toBe('test-unknown-tool')
  })
})
