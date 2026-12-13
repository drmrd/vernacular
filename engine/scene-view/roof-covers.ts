import type * as THREE from 'three'

import { ROOF_COVER } from './element-builder'

/** Each roof cover taken off its parent while the covers are hidden, to that parent. */
export type DetachedCovers = Map<THREE.Object3D, THREE.Object3D>

/** Puts each detached cover back on the parent it was taken from, as that parent's last child,
 *  so sibling order is not kept. */
export function restoreCovers(detached: DetachedCovers): void {
  for (const [cover, parent] of detached) parent.add(cover)
  detached.clear()
}

/** Takes each object under `object` tagged ROOF_COVER off its parent, remembering the parent.
 *  A tagged object goes whole, so nothing inside it is looked at. */
export function detachCovers(object: THREE.Object3D, detached: DetachedCovers): void {
  for (const child of [...object.children]) {
    if (child.userData[ROOF_COVER] === true) {
      object.remove(child)
      detached.set(child, object)
    } else {
      detachCovers(child, detached)
    }
  }
}
