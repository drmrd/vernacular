import { FLOOR_PAINT_KEYS } from '../format/codec/painted-ids'

/** Whether a paint key belongs to a surface of this whole floor, and not to a room or a wall on it. */
export function isFloorPaintKey(key: string, floorId: string): boolean {
  return FLOOR_PAINT_KEYS.some((keyOf) => keyOf(floorId) === key)
}
