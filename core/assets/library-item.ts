import type { FurnitureFootprint } from '../model/types'
import type { AssetReference } from '../model/asset-reference'
import type { AssetKind } from './pack-manifest'

/**
 * A single item surfaced by a library source: everything the browser panel
 * needs to display a card and hand off a reference for placement.
 */
export interface LibraryItem {
  reference: AssetReference
  name: string
  kind: AssetKind
  categories: string[]
  eras: string[]
  /** Architectural styles this item suits; optional so packs predating the field still load. */
  styles?: string[]
  footprint: FurnitureFootprint
  /** Declared height of the item in millimeters; defaults the placed instance's massing height. */
  height: number
  thumbnail?: AssetReference
}
