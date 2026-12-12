import { describe, expect, it } from 'vitest'
import { BUILTIN_ELEMENT_KINDS } from './builtin-kinds'

describe('BUILTIN_ELEMENT_KINDS', () => {
  it('registers the chimney, the roof, and the porch as the built-in element kinds', () => {
    expect(BUILTIN_ELEMENT_KINDS.kinds.map((kind) => kind.id)).toEqual(['chimney', 'roof', 'porch'])
  })
})
