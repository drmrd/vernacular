import { chimneyBuilder } from './chimney-element-builder'
import { createElementBuilderRegistry } from './element-builder-registry'
import { furnitureBuilder } from './furniture-element-builder'
import { openingBuilder } from './opening-element-builder'
import { porchBuilder } from './porch-element-builder'
import { roofBuilder } from './roof-element-builder'
import { roomBuilder } from './room-element-builder'
import { wallBuilder } from './wall-element-builder'

/** The builders in the order the floor build adds its sub-groups. */
export const BUILTIN_ELEMENT_BUILDERS = createElementBuilderRegistry([
  wallBuilder,
  roomBuilder,
  openingBuilder,
  furnitureBuilder,
  roofBuilder,
  chimneyBuilder,
  porchBuilder,
])
