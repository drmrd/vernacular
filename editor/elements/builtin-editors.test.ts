import { describe, expect, it } from 'vitest'
import { OPENING_KIND_ID, ROOM_KIND_ID, WALL_KIND_ID } from '../../core'
import { BUILTIN_ELEMENT_EDITORS } from './builtin-editors'
import { openingEditor } from './opening/opening-editor'
import { roomEditor } from './room/room-editor'
import { wallEditor } from './wall/wall-editor'

describe('BUILTIN_ELEMENT_EDITORS', () => {
  it('holds the wall editor', () => {
    expect(BUILTIN_ELEMENT_EDITORS.editor(WALL_KIND_ID)).toBe(wallEditor)
  })

  it('holds the room editor', () => {
    expect(BUILTIN_ELEMENT_EDITORS.editor(ROOM_KIND_ID)).toBe(roomEditor)
  })

  it('holds the opening editor', () => {
    expect(BUILTIN_ELEMENT_EDITORS.editor(OPENING_KIND_ID)).toBe(openingEditor)
  })
})
