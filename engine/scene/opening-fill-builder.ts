import * as THREE from 'three'

import {
  builtinElementTypes,
  openingFill,
  planToWorld,
  type ElementType,
  type HungSash,
  type OpeningFillExtent,
  type OpeningFillPart,
  type OpeningSceneNode,
  type Point,
  type Registry,
  type Vector3,
} from '../../core'
import type { MaterialProvider } from '../materials/material-provider'

const COMPONENTS_PER_VERTEX = 3

/** The `userData` key under which each built part mesh carries its {@link OpeningFillRole}. */
export const OPENING_FILL_ROLE_KEY = 'openingFillRole'

/** The `userData` key under which each built part mesh of a hung window carries its {@link HungSash}. */
export const OPENING_FILL_SASH_KEY = 'openingFillSash'

/**
 * The sash that a built fill mesh belongs to. Returns `undefined` for a mesh
 * that is not part of a hung-window sash, and for any stamp that is not
 * `'lower'` or `'upper'`.
 */
export function openingFillSashOf(object: THREE.Object3D): HungSash | undefined {
  const stamp: unknown = object.userData[OPENING_FILL_SASH_KEY]
  return stamp === 'lower' || stamp === 'upper' ? stamp : undefined
}

/**
 * Builds the solid body for one opening as a group of thin boxes, one per fill
 * part from {@link openingFill}. The group is named with the opening's id and
 * carries `userData.entityId`, so a raycaster walks up to the opening. Each box
 * is placed in world space through {@link planToWorld}, sharing the wall shell's
 * axis map. Each box is centered across the wall on its part's `acrossOffset`
 * (on the centerline when the part has none), and a part's `sash`, when it has
 * one, is stamped on its mesh under {@link OPENING_FILL_SASH_KEY}.
 */
export function buildOpeningFill(
  node: OpeningSceneNode,
  materials: MaterialProvider,
  elementTypes: Registry<ElementType> = builtinElementTypes,
): THREE.Group {
  const group = new THREE.Group()
  group.name = node.id
  group.userData.entityId = node.id
  for (const part of openingFill(node, elementTypes)) {
    group.add(buildPartMesh(node, part, materials))
  }
  return group
}

function buildPartMesh(
  node: OpeningSceneNode,
  part: OpeningFillPart,
  materials: MaterialProvider,
): THREE.Mesh {
  const geometry = openingBoxGeometry(node, boxExtents(part))
  const mesh = new THREE.Mesh(geometry, materials.material(part.role))
  mesh.userData[OPENING_FILL_ROLE_KEY] = part.role
  if (part.sash !== undefined) {
    mesh.userData[OPENING_FILL_SASH_KEY] = part.sash
  }
  return mesh
}

/** A box corner as a bit per axis: 0 picks the min extent, 1 picks the max. */
interface CornerBits {
  along: 0 | 1
  up: 0 | 1
  across: 0 | 1
}

/** The extents of one box on its three opening-local axes. */
export interface OpeningBoxExtents {
  readonly along: OpeningFillExtent
  readonly up: OpeningFillExtent
  readonly across: OpeningFillExtent
}

/** The end of an extent that each bit of a corner picks. */
const EXTENT_ENDS = ['min', 'max'] as const

/** A place in the frame of an opening: along the wall, up from the floor, and across the wall. */
export interface OpeningPlace {
  readonly along: number
  readonly up: number
  readonly across: number
}

/** Maps a place in the frame of an opening to world space. */
export function openingPlaceToWorld(
  node: OpeningSceneNode,
  { along, up, across }: OpeningPlace,
): Vector3 {
  const planPoint: Point = {
    x: node.center.x + along * node.along.x + across * node.normal.x,
    y: node.center.y + along * node.along.y + across * node.normal.y,
  }
  return planToWorld(planPoint, up)
}

/** Maps an opening-local corner to world space, picking each axis extent by bit. */
function cornerToWorld(
  node: OpeningSceneNode,
  extents: OpeningBoxExtents,
  bits: CornerBits,
): Vector3 {
  return openingPlaceToWorld(node, {
    along: extents.along[EXTENT_ENDS[bits.along]],
    up: extents.up[EXTENT_ENDS[bits.up]],
    across: extents.across[EXTENT_ENDS[bits.across]],
  })
}

/** One box face: its four corners in order around the face. */
type Quad = readonly [CornerBits, CornerBits, CornerBits, CornerBits]

/** A corner from its three axis bits, for the named face tables below. */
function cornerBits(along: 0 | 1, up: 0 | 1, across: 0 | 1): CornerBits {
  return { along, up, across }
}

// The six faces of the box, each named for the axis and polarity it lies on. The
// corner order only has to enclose the face.
const ALONG_MIN_FACE: Quad = [
  cornerBits(0, 0, 0),
  cornerBits(0, 0, 1),
  cornerBits(0, 1, 1),
  cornerBits(0, 1, 0),
]
const ALONG_MAX_FACE: Quad = [
  cornerBits(1, 0, 0),
  cornerBits(1, 1, 0),
  cornerBits(1, 1, 1),
  cornerBits(1, 0, 1),
]
const UP_MIN_FACE: Quad = [
  cornerBits(0, 0, 0),
  cornerBits(1, 0, 0),
  cornerBits(1, 0, 1),
  cornerBits(0, 0, 1),
]
const UP_MAX_FACE: Quad = [
  cornerBits(0, 1, 0),
  cornerBits(0, 1, 1),
  cornerBits(1, 1, 1),
  cornerBits(1, 1, 0),
]
const ACROSS_MIN_FACE: Quad = [
  cornerBits(0, 0, 0),
  cornerBits(0, 1, 0),
  cornerBits(1, 1, 0),
  cornerBits(1, 0, 0),
]
const ACROSS_MAX_FACE: Quad = [
  cornerBits(0, 0, 1),
  cornerBits(1, 0, 1),
  cornerBits(1, 1, 1),
  cornerBits(0, 1, 1),
]

const BOX_FACES: ReadonlyArray<Quad> = [
  ALONG_MIN_FACE,
  ALONG_MAX_FACE,
  UP_MIN_FACE,
  UP_MAX_FACE,
  ACROSS_MIN_FACE,
  ACROSS_MAX_FACE,
]

/**
 * The two extents of one fill-part box, centered across the wall on the part's
 * track offset. The builder applies the offset as given and does not limit it,
 * so a box can end up outside the wall. The fill in `core/` decides the offset,
 * so a limit for a thin wall belongs there.
 */
function boxExtents(part: OpeningFillPart): OpeningBoxExtents {
  const half = part.thickness / 2
  const offset = part.acrossOffset ?? 0
  return {
    along: part.along,
    up: part.up,
    across: { min: offset - half, max: offset + half },
  }
}

/** The two triangles of one box face as a flat world-position array. */
function facePositions(
  node: OpeningSceneNode,
  extents: OpeningBoxExtents,
  [p, q, r, s]: Quad,
): number[] {
  // Two triangles split the quad on the p->r diagonal: (p, q, r) and (p, r, s).
  return [p, q, r, p, r, s].flatMap((corner) => {
    const world = cornerToWorld(node, extents, corner)
    return [world.x, world.y, world.z]
  })
}

/** The 6 faces (12 triangles) of one box as a flat world-position array. */
function boxPositions(node: OpeningSceneNode, extents: OpeningBoxExtents): number[] {
  return BOX_FACES.flatMap((face) => facePositions(node, extents, face))
}

/** The top face of the box of {@link openingBoxGeometry}, at the same world positions. */
export function openingBoxTopPositions(
  node: OpeningSceneNode,
  extents: OpeningBoxExtents,
): number[] {
  return facePositions(node, extents, UP_MAX_FACE)
}

/** The other five faces of that box, at the same world positions. */
export function openingBoxPositionsBelowTop(
  node: OpeningSceneNode,
  extents: OpeningBoxExtents,
): number[] {
  return BOX_FACES.filter((face) => face !== UP_MAX_FACE).flatMap((face) =>
    facePositions(node, extents, face),
  )
}

/**
 * One box in the frame of an opening, in world coordinates. The winding is not kept outward, so
 * its material must render DoubleSide.
 */
export function openingBoxGeometry(
  node: OpeningSceneNode,
  extents: OpeningBoxExtents,
): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(boxPositions(node, extents), COMPONENTS_PER_VERTEX),
  )
  geometry.computeVertexNormals()
  return geometry
}
