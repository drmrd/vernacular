import type { FurnitureInstance } from '../../core'

/**
 * Identity of the values the furniture inspector fields seed at mount. The fit is left out on
 * purpose: the fit switch reads its value from props, and a remount would drop keyboard focus.
 */
export function furnitureInspectorKey(furniture: FurnitureInstance): string {
  return [
    furniture.id,
    furniture.rotation,
    furniture.footprint.width,
    furniture.footprint.depth,
    furniture.height,
    furniture.elevationZ,
    furniture.name ?? '',
  ].join(':')
}
