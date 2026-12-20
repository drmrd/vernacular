import type { FurnitureInstance } from '../../core'

/**
 * Identity of the furniture inspector fields, which remount when it changes. Only the name field
 * needs that, since its text is set once, at mount; the angle field follows the rotation without it.
 * The footprint, the fit, the height, and the elevation are left out on purpose: those fields follow
 * their props, and a remount would drop keyboard focus.
 */
export function furnitureInspectorKey(furniture: FurnitureInstance): string {
  return [furniture.id, furniture.rotation, furniture.name ?? ''].join(':')
}
