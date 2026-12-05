import type { FurnitureInstance } from '../../core'

/**
 * Identity of the values the furniture inspector fields seed at mount. The fit, the height, and the
 * elevation are left out on purpose: those fields read their value from props, and a remount
 * would drop keyboard focus.
 */
export function furnitureInspectorKey(furniture: FurnitureInstance): string {
  return [
    furniture.id,
    furniture.rotation,
    furniture.footprint.width,
    furniture.footprint.depth,
    furniture.name ?? '',
  ].join(':')
}
