import type { FacetWall } from '../bay/bay-expansion'
import type { ElementRef } from '../elements/element-ref'
import type { Wall } from '../model/types'
import { BAY_KIND_ID } from './bay-kind'

/** The bay that a wall is a facet of, or undefined for a drawn wall. */
export function bayOfFacet(wall: Wall | FacetWall): ElementRef | undefined {
  return 'bayId' in wall ? { kind: BAY_KIND_ID, id: wall.bayId } : undefined
}
