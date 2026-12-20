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
