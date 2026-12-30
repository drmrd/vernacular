import type { Color } from '../color/color'
import { NEUTRAL_COLOR, shownColor } from '../color/shown-color'
import type { AssetReference } from './asset-reference'

/**
 * A reference to a paintable surface. The scene graph does not yet model wall
 * faces, floor surfaces, or ceilings as first-class nodes, so a surface is
 * addressed by the model entity it belongs to plus a discriminator. When the
 * three-dimensional track adds surface nodes, they carry this same SurfaceRef so
 * the painted preview reads the paint store keyed below.
 */
export type SurfaceRef =
  // `region` is the optional face-subdivision seam (ADR-0056); absent means the whole face.
  // `towardRoom` is the scene id of a room. It limits a highlight of the face to the stretch toward
  // that room, and it is not part of the key.
  | {
      kind: 'wall-face'
      wallId: string
      side: 'left' | 'right'
      region?: string
      towardRoom?: string
    }
  | { kind: 'floor'; floorId: string }
  | { kind: 'ceiling'; floorId: string }
  // The cladding of a story, which the outdoor faces of its walls take.
  | { kind: 'story-exterior'; floorId: string }
  // The covering of a story, which the walls of its rooms take.
  | { kind: 'story-walls'; floorId: string }
  // `scope` says which finishes suit the region and is not part of the key (ADR-0326).
  | { kind: 'finish-region'; regionId: string; scope: 'room' | 'story-exterior' }
  // `tier` names an upper plane above a break (1 is the first) and has meaning only with an `edgeId`.
  | { kind: 'roof-plane'; roofId: string; edgeId?: string; tier?: number }
  | { kind: 'roof-deck'; roofId: string }
  | { kind: 'gable-wall'; roofId: string; edgeId: string; side: 'outside' | 'inside' }
  | { kind: 'roof-trim'; roofId: string }
  | { kind: 'roof-gutter'; roofId: string }
  | { kind: 'chimney'; chimneyId: string }
  | { kind: 'porch-floor'; porchId: string }
  | { kind: 'porch-ceiling'; porchId: string }
  // `tier` names an upper plane above a break, as on a `roof-plane`.
  | { kind: 'porch-roof'; porchId: string; edgeId?: string; tier?: number }
  | { kind: 'porch-roof-deck'; porchId: string }
  | { kind: 'porch-gutter'; porchId: string }
  // `stepsId` names one flight and has meaning only with the part `steps`; absent means every flight.
  | { kind: 'porch-part'; porchId: string; part: PorchPart; stepsId?: string }
  | RoomSurfaceRef

export type PorchPart = 'columns' | 'piers' | 'steps' | 'railing' | 'trim' | 'base'

export type RoomSurfaceKind = 'room-floor' | 'room-ceiling' | 'room-walls'

export interface RoomSurfaceRef {
  kind: RoomSurfaceKind
  /** The story, so the default is found from the reference alone. */
  floorId: string
  /** The room's scene id; every room has one. */
  roomId: string
  /** Absent until the room has a record. */
  roomRecordId?: string
}

/** A brick without its mortar, and the width of the joint between bricks. Millimeters. */
export interface BrickSize {
  /** @exclusiveMinimum 0 */
  length: number
  /**
   * The depth of the brick into the wall, which is the length of a header on the face.
   * @exclusiveMinimum 0
   */
  width: number
  /** @exclusiveMinimum 0 */
  joint: number
}

/**
 * A surface treatment (ADR-0056). A `pattern` treatment names a surface-pattern registry entry
 * (floor, roofing, cladding, or interior wall covering), the `scale` and the resolved colors the
 * pattern is drawn in. `scale` is the motif unit size in millimeters: the plank width, the tile
 * size, the shingle or slate exposure, the seam spacing, the parquet block size, the lapped board
 * exposure, the batten spacing, or the stone or brick course height (ADR-0270). On an interior wall
 * covering it is the repeat of a paper, the bead spacing, the board width, or the tile height
 * (ADR-0314). `brick` belongs to a brick bond and means nothing on another pattern (ADR-0296). Its
 * lengths are actual sizes, without mortar. In a brick bond `scale` is the height of a course with
 * its joint, and it does not scale the lengths of `brick`. A `tiled-image` treatment names a
 * texture by content-addressed reference, turns it by `rotation` degrees, and carries the `tint` a
 * surface shows without the image.
 */
export type SurfaceTreatment =
  | { kind: 'solid'; color: Color; finishId: string }
  | { kind: 'pattern'; patternId: string; scale: number; colors: Color[]; brick?: BrickSize }
  | { kind: 'tiled-image'; texture: AssetReference; rotation: number; tint: Color }

export function solidTreatment(color: Color, finishId: string): SurfaceTreatment {
  return { kind: 'solid', color, finishId }
}

export function patternTreatment(
  patternId: string,
  scale: number,
  colors: Color[],
): SurfaceTreatment {
  return { kind: 'pattern', patternId, scale, colors }
}

export function tiledImageTreatment(
  texture: AssetReference,
  options: { tint: Color; rotation?: number },
): SurfaceTreatment {
  return { kind: 'tiled-image', texture, rotation: options.rotation ?? 0, tint: options.tint }
}

/**
 * The color that stands for a surface as it is stored: solid color, first pattern color, tint, or
 * neutral. A change that does not choose a color stores this one again, so a color that cannot be
 * read keeps its text (ADR-0330).
 */
export function storedTint(treatment: SurfaceTreatment | undefined): Color {
  if (treatment === undefined) {
    return NEUTRAL_COLOR
  }
  switch (treatment.kind) {
    case 'solid':
      return treatment.color
    case 'tiled-image':
      return treatment.tint
    case 'pattern':
      return treatment.colors[0] ?? NEUTRAL_COLOR
  }
}

/** The color a surface shows without an image: its stored tint, drawn as `shownColor` says. */
export function surfaceTint(treatment: SurfaceTreatment | undefined): Color {
  return shownColor(storedTint(treatment))
}

/** The sRGB hex a 2D plan tints a surface with: the solid color, a pattern's base color, or a tint. */
export function surfaceTintHex(treatment: SurfaceTreatment): string {
  return surfaceTint(treatment).srgbHex
}

/**
 * The paint map without one entry. An absent entry returns the same map, so callers
 * can tell nothing changed; an emptied map collapses to `undefined`, because the paint
 * field treats an absent map as "none".
 */
export function withoutPaintEntry(
  paint: Record<string, SurfaceTreatment> | undefined,
  key: string,
): Record<string, SurfaceTreatment> | undefined {
  if (paint === undefined || !Object.hasOwn(paint, key)) {
    return paint
  }
  const next = { ...paint }
  delete next[key]
  return Object.keys(next).length > 0 ? next : undefined
}

/**
 * The paint map without the keys `isRemoved` matches. The same map when none matched;
 * `undefined` when it empties, because the paint field treats an absent map as "none".
 */
export function withoutPaintKeys(
  paint: Record<string, SurfaceTreatment> | undefined,
  isRemoved: (key: string) => boolean,
): Record<string, SurfaceTreatment> | undefined {
  if (paint === undefined) {
    return paint
  }
  const kept = Object.entries(paint).filter(([key]) => !isRemoved(key))
  if (kept.length === Object.keys(paint).length) {
    return paint
  }
  return kept.length > 0 ? Object.fromEntries(kept) : undefined
}

/**
 * Joins the parts of a surface key. Only two owner ids may contain it: the wall id of a wall face
 * (the id of a facet of a bay does) and the room id of a room surface. `surfaceKeyOwnerId` reads
 * both, the first up to the side and the second to the end of the key.
 */
export const SURFACE_KEY_SEPARATOR = ':'

/** The stable string key the paint store is keyed by. Derivation-independent. */
export function surfaceKey(ref: SurfaceRef): string {
  return surfaceKeyParts(ref).join(SURFACE_KEY_SEPARATOR)
}

/** Whether a paint key names one of these kinds and this owner id, in the `surfaceKey` format. */
export function paintKeyOwnedBy(key: string, kinds: ReadonlySet<string>, ownerId: string): boolean {
  const [kind] = key.split(SURFACE_KEY_SEPARATOR)
  return kinds.has(kind ?? '') && surfaceKeyOwnerId(key) === ownerId
}

const WALL_FACE_SIDES: ReadonlySet<string> = new Set(['left', 'right'])

/* eslint-disable @typescript-eslint/naming-convention -- the keys are surface kinds, which are data. */
/** The kind of story surface that each kind of room surface falls back to. */
const STORY_KIND_OF_ROOM_KIND = {
  'room-floor': 'floor',
  'room-ceiling': 'ceiling',
  'room-walls': 'story-walls',
} as const satisfies Record<RoomSurfaceKind, StorySurfaceRef['kind']>
/* eslint-enable @typescript-eslint/naming-convention */

export const ROOM_SURFACE_KINDS: ReadonlySet<string> = new Set(Object.keys(STORY_KIND_OF_ROOM_KIND))

/**
 * The id of the element a surface key belongs to, or '' for a malformed key. That is its second
 * part, except on a wall face, whose wall id runs up to the side: the id of a facet of a bay holds
 * the separator. A room surface's owner id (the room's record id, or the room id of a room without
 * a record) is the whole rest of the key, because it may hold it too.
 */
export function surfaceKeyOwnerId(key: string): string {
  const parts = key.split(SURFACE_KEY_SEPARATOR)
  if (ROOM_SURFACE_KINDS.has(parts[0] ?? '')) {
    return parts.slice(1).join(SURFACE_KEY_SEPARATOR)
  }
  const sideIndex = parts.findIndex((part, index) => index > 1 && WALL_FACE_SIDES.has(part))
  if (parts[0] === 'wall-face' && sideIndex !== -1) {
    return parts.slice(1, sideIndex).join(SURFACE_KEY_SEPARATOR)
  }
  return parts[1] ?? ''
}

function surfaceKeyParts(ref: SurfaceRef): string[] {
  if (isPorchSurface(ref)) {
    return porchSurfaceKeyParts(ref)
  }
  if (isRoofSurface(ref)) {
    return roofSurfaceKeyParts(ref)
  }
  if (isRoomSurface(ref)) {
    return roomSurfaceKeyParts(ref.kind, ref.roomRecordId ?? ref.roomId)
  }
  if (isStorySurface(ref)) {
    return [ref.kind, ref.floorId]
  }
  switch (ref.kind) {
    case 'wall-face':
      return withOptionalPart([ref.kind, ref.wallId, ref.side], ref.region)
    case 'finish-region':
      return [ref.kind, ref.regionId]
    case 'chimney':
      return [ref.kind, ref.chimneyId]
  }
}

type StorySurfaceRef = Exclude<Extract<SurfaceRef, { floorId: string }>, RoomSurfaceRef>

function isStorySurface(ref: Exclude<SurfaceRef, RoomSurfaceRef>): ref is StorySurfaceRef {
  return 'floorId' in ref
}

export type RoofSurfaceRef = Extract<SurfaceRef, { roofId: string }>

/** The roof family is every ref that carries a `roofId`, so a new roof kind needs no edit here. */
function isRoofSurface(ref: SurfaceRef): ref is RoofSurfaceRef {
  return 'roofId' in ref
}

function roofSurfaceKeyParts(ref: RoofSurfaceRef): string[] {
  switch (ref.kind) {
    case 'roof-plane':
      return withEdgeAndTier([ref.kind, ref.roofId], ref.edgeId, ref.tier)
    case 'gable-wall':
      return [ref.kind, ref.roofId, ref.edgeId, ref.side]
    case 'roof-deck':
    case 'roof-trim':
    case 'roof-gutter':
      return [ref.kind, ref.roofId]
  }
}

export type PorchSurfaceRef = Extract<SurfaceRef, { porchId: string }>

/** The porch family is every ref that carries a `porchId`, so a new porch kind needs no edit here. */
export function isPorchSurface(ref: SurfaceRef): ref is PorchSurfaceRef {
  return 'porchId' in ref
}

function porchSurfaceKeyParts(ref: PorchSurfaceRef): string[] {
  switch (ref.kind) {
    case 'porch-floor':
    case 'porch-ceiling':
    case 'porch-roof-deck':
    case 'porch-gutter':
      return [ref.kind, ref.porchId]
    case 'porch-roof':
      return withEdgeAndTier([ref.kind, ref.porchId], ref.edgeId, ref.tier)
    case 'porch-part':
      return withOptionalPart([ref.kind, ref.porchId, ref.part], ref.stepsId)
  }
}

export function isRoomSurface(ref: SurfaceRef): ref is RoomSurfaceRef {
  return 'roomId' in ref
}

function roomSurfaceKeyParts(kind: RoomSurfaceKind, roomKeyId: string): string[] {
  return [kind, roomKeyId]
}

export function roomSurfaceRef(
  kind: RoomSurfaceKind,
  room: { readonly id: string; readonly floorId: string; readonly recordId?: string },
): RoomSurfaceRef {
  const ref: RoomSurfaceRef = { kind, floorId: room.floorId, roomId: room.id }
  return room.recordId === undefined ? ref : { ...ref, roomRecordId: room.recordId }
}

export function roomSurfaceKey(kind: RoomSurfaceKind, roomRecordId: string): string {
  return roomSurfaceKeyParts(kind, roomRecordId).join(SURFACE_KEY_SEPARATOR)
}

/** The surface of the whole story that a room surface falls back to. */
export function storySurfaceOf(ref: RoomSurfaceRef): SurfaceRef {
  return { kind: STORY_KIND_OF_ROOM_KIND[ref.kind], floorId: ref.floorId }
}

/** The edge of a roof plane, then its `upper-<tier>` part: the one place a tier is encoded in a key. */
function withEdgeAndTier(
  parts: string[],
  edgeId: string | undefined,
  tier: number | undefined,
): string[] {
  return withOptionalPart(
    withOptionalPart(parts, edgeId),
    tier === undefined ? undefined : `upper-${tier}`,
  )
}

function withOptionalPart(parts: string[], optionalPart: string | undefined): string[] {
  return optionalPart === undefined ? parts : [...parts, optionalPart]
}
