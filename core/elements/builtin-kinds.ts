import { chimneyKind } from '../scene/chimney-kind'
import { porchKind } from '../scene/porch-kind'
import { roofKind } from '../scene/roof-kind'
import { createElementKindRegistry, type ElementKindRegistry } from './element-kind'

export const BUILTIN_ELEMENT_KINDS: ElementKindRegistry = createElementKindRegistry([
  chimneyKind,
  roofKind,
  porchKind,
])
