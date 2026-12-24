import type { ElementRef } from '../elements/element-ref'

export const BAY_KIND_ID = 'bay'

/** `bay:<bayId>`, the id of the node of a bay. */
export function bayNodeId(bayId: string): string {
  return `${BAY_KIND_ID}:${bayId}`
}

/** The element a bay node stands for. */
export function bayElementRef(bayId: string): ElementRef {
  return { kind: BAY_KIND_ID, id: bayId }
}

/** The part of the wall id of a facet between the id of its bay node and its index. */
const FACET_PART = ':facet:'

/** `bay:<bayId>:facet:`, the start of the wall id of each facet of a bay. */
export function facetWallIdPrefix(bayId: string): string {
  return `${bayNodeId(bayId)}${FACET_PART}`
}

/** `bay:<bayId>:facet:<index>`, the wall id of a facet of a bay, usable wherever a wall id is used. */
export function facetWallId(bayId: string, index: number): string {
  return `${facetWallIdPrefix(bayId)}${index}`
}

const FACET_WALL_ID = new RegExp(`^${BAY_KIND_ID}:(.+)${FACET_PART}(\\d+)$`)

/** The bay and the index of the facet that `wallId` names, or undefined for any other wall id. */
export function facetOfWallId(wallId: string): { bayId: string; index: number } | undefined {
  const match = FACET_WALL_ID.exec(wallId)
  if (match === null) return undefined
  return { bayId: match[1] as string, index: Number(match[2]) }
}

/** The element that the wall id names: the bay for a facet of one, or else the drawn wall. */
export function wallElementRef(wallId: string): ElementRef {
  const facet = facetOfWallId(wallId)
  return facet === undefined ? { kind: 'wall', id: wallId } : bayElementRef(facet.bayId)
}
