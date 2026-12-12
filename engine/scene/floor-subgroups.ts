import * as THREE from 'three'

import type { SceneNode } from '../../core'

/**
 * Assembles a floor's root group from its node and pre-built sub-groups: a floor
 * group named with the node id, carrying its entity id and elevation, holding the
 * sub-groups, wrapped in a root group (mirroring the built-scene root shape).
 */
export function assembleFloorRoot(node: SceneNode, subgroups: THREE.Object3D[]): THREE.Group {
  const floorGroup = new THREE.Group()
  floorGroup.name = node.id
  floorGroup.userData.entityId = node.id
  // Elevation is in millimetres; world units are millimetres throughout (no scale factor).
  floorGroup.position.y = node.elevation
  for (const subgroup of subgroups) {
    floorGroup.add(subgroup)
  }
  const root = new THREE.Group()
  root.add(floorGroup)
  return root
}
