import { createElementEditorRegistry, type ElementEditorRegistry } from './element-editor'
import { bayEditor } from './bay/bay-editor'
import { chimneyEditor } from './chimney/chimney-editor'
import { dimensionEditor } from './dimension/dimension-editor'
import { furnitureEditor } from './furniture/furniture-editor'
import { openingEditor } from './opening/opening-editor'
import { porchEditor } from './porch/porch-editor'
import { roofEditor } from './roof/roof-editor'
import { roomEditor } from './room/room-editor'
import { stairEditor } from './stair/stair-editor'
import { wallEditor } from './wall/wall-editor'

export const BUILTIN_ELEMENT_EDITORS: ElementEditorRegistry = createElementEditorRegistry([
  wallEditor,
  roomEditor,
  openingEditor,
  dimensionEditor,
  furnitureEditor,
  stairEditor,
  chimneyEditor,
  roofEditor,
  porchEditor,
  bayEditor,
])
