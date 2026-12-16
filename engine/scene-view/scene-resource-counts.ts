import * as THREE from 'three'

import { collectResources, isCacheHeld, type GpuResource } from '../scene/dispose-object'

export interface SceneResourceCounts {
  geometries: number
  materials: number
  textures: number
}

/**
 * What a scene view holds and frees: object trees, and the materials and textures of its providers.
 */
export interface HeldResources {
  objects: THREE.Object3D[]
  materials: THREE.Material[]
  textures: THREE.Texture[]
}

/**
 * Counts the geometries, materials, and textures the object trees draw with, and the providers'
 * materials and pattern textures, each once however many objects or trees share it. Any other
 * cache-held resource (the image texture cache's, a model template's) is not counted: its
 * long-lived owner frees it, not the view. A provider marks its materials and pattern textures held too, but the view frees the
 * provider, so they count.
 */
export function countSceneResources(held: HeldResources): SceneResourceCounts {
  const resources = new Set<GpuResource>([...held.materials, ...held.textures])
  for (const root of held.objects) {
    for (const resource of collectResources(root)) {
      if (!isCacheHeld(resource)) resources.add(resource)
    }
  }
  const counts = { geometries: 0, materials: 0, textures: 0 }
  for (const resource of resources) {
    if (resource instanceof THREE.BufferGeometry) counts.geometries += 1
    else if (resource instanceof THREE.Material) counts.materials += 1
    else counts.textures += 1
  }
  return counts
}
