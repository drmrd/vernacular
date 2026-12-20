import { bayKind } from '../scene/bay-kind'
import { chimneyKind } from '../scene/chimney-kind'
import { dimensionKind } from '../scene/dimension-kind'
import { furnitureKind } from '../scene/furniture-kind'
import { openingKind } from '../scene/opening-kind'
import { porchKind } from '../scene/porch-kind'
import { roofKind } from '../scene/roof-kind'
import { roomKind } from '../scene/room-kind'
import { stairKind } from '../scene/stair-kind'
import { underlayKind } from '../scene/underlay-kind'
import { wallKind } from '../scene/wall-kind'
import { createElementKindRegistry, type ElementKindRegistry } from './element-kind'

export const BUILTIN_ELEMENT_KINDS: ElementKindRegistry = createElementKindRegistry([
  // Order matters: porchKind after wallKind marks a porch moved with its wall against the moved wall.
  wallKind,
  roomKind,
  openingKind,
  dimensionKind,
  stairKind,
  furnitureKind,
  underlayKind,
  chimneyKind,
  roofKind,
  porchKind,
  bayKind,
])
