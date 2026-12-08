import { describe, expect, it } from 'vitest'
import { BUILTIN_ELEMENT_KINDS } from './builtin-kinds'

describe('BUILTIN_ELEMENT_KINDS', () => {
  it('registers the chimney as the only built-in element kind', () => {
    expect(BUILTIN_ELEMENT_KINDS.kinds.map((kind) => kind.id)).toEqual(['chimney'])
  })
})
