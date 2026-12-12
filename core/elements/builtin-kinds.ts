import { chimneyKind } from '../scene/chimney-kind'
import { createElementKindRegistry, type ElementKindRegistry } from './element-kind'

export const BUILTIN_ELEMENT_KINDS: ElementKindRegistry = createElementKindRegistry([chimneyKind])
