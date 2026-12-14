import { describe, expect, it } from 'vitest'
import { WALL_KIND_ID } from '../../core'
import { BUILTIN_ELEMENT_EDITORS } from './builtin-editors'
import { wallEditor } from './wall/wall-editor'

describe('BUILTIN_ELEMENT_EDITORS', () => {
  it('holds the wall editor', () => {
    expect(BUILTIN_ELEMENT_EDITORS.editor(WALL_KIND_ID)).toBe(wallEditor)
  })
})
