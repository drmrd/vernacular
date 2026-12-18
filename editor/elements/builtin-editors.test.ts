import { describe, expect, it } from 'vitest'
import {
  CHIMNEY_KIND_ID,
  DIMENSION_KIND_ID,
  FURNITURE_KIND_ID,
  OPENING_KIND_ID,
  PORCH_KIND_ID,
  ROOF_KIND_ID,
  ROOM_KIND_ID,
  STAIR_KIND_ID,
  WALL_KIND_ID,
} from '../../core'
import { BUILTIN_ELEMENT_EDITORS } from './builtin-editors'
import { chimneyEditor } from './chimney/chimney-editor'
import { dimensionEditor } from './dimension/dimension-editor'
import { furnitureEditor } from './furniture/furniture-editor'
import { openingEditor } from './opening/opening-editor'
import { porchEditor } from './porch/porch-editor'
import { roofEditor } from './roof/roof-editor'
import { roomEditor } from './room/room-editor'
import { stairEditor } from './stair/stair-editor'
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

  it('holds the dimension editor', () => {
    expect(BUILTIN_ELEMENT_EDITORS.editor(DIMENSION_KIND_ID)).toBe(dimensionEditor)
  })

  it('holds the furniture editor', () => {
    expect(BUILTIN_ELEMENT_EDITORS.editor(FURNITURE_KIND_ID)).toBe(furnitureEditor)
  })

  it('holds the stair editor', () => {
    expect(BUILTIN_ELEMENT_EDITORS.editor(STAIR_KIND_ID)).toBe(stairEditor)
  })

  it('holds the chimney editor', () => {
    expect(BUILTIN_ELEMENT_EDITORS.editor(CHIMNEY_KIND_ID)).toBe(chimneyEditor)
  })

  it('holds the roof editor', () => {
    expect(BUILTIN_ELEMENT_EDITORS.editor(ROOF_KIND_ID)).toBe(roofEditor)
  })

  it('holds the porch editor', () => {
    expect(BUILTIN_ELEMENT_EDITORS.editor(PORCH_KIND_ID)).toBe(porchEditor)
  })
})
