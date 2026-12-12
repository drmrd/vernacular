import type { disposeObject } from '../scene/dispose-object'
import type { PhysicalMaterialProvider } from '../materials/physical-material-provider'

type RetiredObject = Parameters<typeof disposeObject>[0]

/**
 * What reconciles replaced and nothing draws any more: rebuilt sub-groups, ground planes of
 * dropped scenes, superseded empty-graph scenes, and providers whose build lineage ended. They
 * wait here rather than being freed at once, because a render must not free what the scene on
 * screen may still draw; releaseRetired frees them once the scene the latest reconcile returned
 * is the one drawn. Disposing the reconciler routes everything it holds through the queue too.
 * One free happens at once: a cache hit with a new grade swaps the cached scene's ground plane
 * in place (refreshGroundPlane), and the old plane is detached in the same call, so no root
 * can draw it after it is freed.
 */
export interface RetiredResources {
  objects: Set<RetiredObject>
  providers: Set<PhysicalMaterialProvider>
}
