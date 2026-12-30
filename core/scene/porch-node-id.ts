import type { ElementRef } from '../elements/element-ref'
import type { PorchPart, PorchSurfaceRef } from '../model/paint'

export const PORCH_NODE_PREFIX = 'porch:'

/** `porch:<porchId>`, the id of both the porch node and its roof node. */
export function porchNodeId(porchId: string): string {
  return `${PORCH_NODE_PREFIX}${porchId}`
}

/** The element a porch node and its roof node stand for. */
export function porchElementRef(porchId: string): ElementRef {
  return { kind: 'porch', id: porchId }
}

/** The paint surface of one part of a porch. */
export function porchPartSurface(porchId: string, part: PorchPart): PorchSurfaceRef {
  return { kind: 'porch-part', porchId, part }
}

/** The paint surface of one flight of the steps of a porch. */
export function porchFlightSurface(porchId: string, stepsId: string): PorchSurfaceRef {
  return { kind: 'porch-part', porchId, part: 'steps', stepsId }
}
