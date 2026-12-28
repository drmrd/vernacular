import {
  roomSurfaceKey,
  surfaceKey,
  type RoomSurfaceKind,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../model/paint'
import type { Project } from '../../model/types'

/** The key under which the finish of one kind of surface is stored for an owner. It ends with the id. */
export type PaintKeyOf = (ownerId: string) => string

/** The kinds of surface that belong to a whole floor. Each room surface names its floor too. */
type FloorSurfaceKind = Exclude<Extract<SurfaceRef, { floorId: string }>['kind'], RoomSurfaceKind>

/** The kinds of surface that belong to a finish region. */
type RegionSurfaceKind = Extract<SurfaceRef, { regionId: string }>['kind']

// Each list has every kind of its owner, by type: a new kind has to follow a copied id as well.
/* eslint-disable @typescript-eslint/naming-convention -- the keys are surface kinds, which are data. */
/** The keys of the surfaces that belong to a whole floor. */
export const FLOOR_PAINT_KEYS: readonly PaintKeyOf[] = Object.values({
  floor: (floorId) => surfaceKey({ kind: 'floor', floorId }),
  ceiling: (floorId) => surfaceKey({ kind: 'ceiling', floorId }),
  'story-exterior': (floorId) => surfaceKey({ kind: 'story-exterior', floorId }),
  'story-walls': (floorId) => surfaceKey({ kind: 'story-walls', floorId }),
} satisfies Record<FloorSurfaceKind, PaintKeyOf>)

/** The keys of the surfaces that belong to the room of a room record. */
export const ROOM_PAINT_KEYS: readonly PaintKeyOf[] = Object.values({
  'room-floor': (recordId) => roomSurfaceKey('room-floor', recordId),
  'room-ceiling': (recordId) => roomSurfaceKey('room-ceiling', recordId),
  'room-walls': (recordId) => roomSurfaceKey('room-walls', recordId),
} satisfies Record<RoomSurfaceKind, PaintKeyOf>)

/** The key of a finish region. The kind of its scope is not part of the key, so either one serves. */
export const REGION_PAINT_KEYS: readonly PaintKeyOf[] = Object.values({
  'finish-region': (regionId) => surfaceKey({ kind: 'finish-region', regionId, scope: 'room' }),
} satisfies Record<RegionSurfaceKind, PaintKeyOf>)
/* eslint-enable @typescript-eslint/naming-convention */

/** The id of an original and the new id of its copy. */
export interface CopiedId {
  readonly originalId: string
  readonly copyId: string
}

/** The ids that own a finish under one of the keys. */
export function paintedIds(
  paint: Record<string, SurfaceTreatment> | undefined,
  keys: readonly PaintKeyOf[],
): string[] {
  const prefixes = keys.map((keyOf) => keyOf(''))
  return Object.keys(paint ?? {}).flatMap((key) =>
    prefixes.filter((prefix) => key.startsWith(prefix)).map((prefix) => key.slice(prefix.length)),
  )
}

/** The paint in which each copy also has the finishes that its original has under the keys. */
function withFinishesOfCopies(
  paint: Record<string, SurfaceTreatment>,
  copies: readonly CopiedId[],
  keys: readonly PaintKeyOf[],
): Record<string, SurfaceTreatment> {
  const added = copies.flatMap(({ originalId, copyId }) =>
    keys.flatMap((keyOf) => {
      const finish = paint[keyOf(originalId)]
      return finish === undefined ? [] : [[keyOf(copyId), finish] as const]
    }),
  )
  return { ...paint, ...Object.fromEntries(added) }
}

/** The project in which each copy also has the finishes that its original has under the keys. */
export function withPaintOfCopies(
  project: Project,
  copies: readonly CopiedId[],
  keys: readonly PaintKeyOf[],
): Project {
  const { paint } = project
  return paint === undefined
    ? project
    : { ...project, paint: withFinishesOfCopies(paint, copies, keys) }
}
