import { surfaceKey, type RoomSurfaceKind, type SurfaceRef } from '../model/paint'

/** The kinds of surface that belong to a whole floor. Each room surface names its floor too. */
type FloorSurfaceKind = Exclude<Extract<SurfaceRef, { floorId: string }>['kind'], RoomSurfaceKind>

// The list has every kind of a floor, by type: a new kind has to follow a copied id as well, and has
// to go with a removed story.
/* eslint-disable @typescript-eslint/naming-convention -- the keys are surface kinds, which are data. */
/** The keys of the surfaces that belong to a whole floor. */
export const FLOOR_PAINT_KEYS: readonly ((floorId: string) => string)[] = Object.values({
  floor: (floorId) => surfaceKey({ kind: 'floor', floorId }),
  ceiling: (floorId) => surfaceKey({ kind: 'ceiling', floorId }),
  'story-exterior': (floorId) => surfaceKey({ kind: 'story-exterior', floorId }),
  'story-walls': (floorId) => surfaceKey({ kind: 'story-walls', floorId }),
} satisfies Record<FloorSurfaceKind, (floorId: string) => string>)
/* eslint-enable @typescript-eslint/naming-convention */

/** Whether a paint key belongs to a surface of this whole floor, and not to a room or a wall on it. */
export function isFloorPaintKey(key: string, floorId: string): boolean {
  return FLOOR_PAINT_KEYS.some((keyOf) => keyOf(floorId) === key)
}
