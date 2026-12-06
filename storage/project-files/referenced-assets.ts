import type { AssetReference, Project, UnderlaySource } from '../../core'

function underlayAssetRef(source: UnderlaySource): AssetReference {
  if (source.kind === 'raster') {
    return source.image
  }
  if (source.kind === 'document') {
    return source.document
  }
  return source.scene
}

/**
 * Every AssetReference the document references: placed furniture, underlay
 * sources, and finish textures.
 * `readAssetHashes` in `core/format/best-effort-read.ts` keeps a parallel list
 * of the same reference places, so a new place goes in both. The reader
 * deliberately skips the finish kind check, because it reads unchecked data.
 */
export function collectReferencedAssets(project: Project): AssetReference[] {
  const references: AssetReference[] = []
  for (const floor of project.floors) {
    for (const item of floor.furniture) {
      references.push(item.assetRef)
    }
    for (const underlay of floor.underlays) {
      references.push(underlayAssetRef(underlay.source))
    }
  }
  for (const treatment of Object.values(project.paint ?? {})) {
    if (treatment.kind === 'tiled-image') {
      references.push(treatment.texture)
    }
  }
  return references
}
