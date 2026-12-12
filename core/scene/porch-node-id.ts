export const PORCH_NODE_PREFIX = 'porch:'

/** `porch:<porchId>`, the id of both the porch node and its roof node. */
export function porchNodeId(porchId: string): string {
  return `${PORCH_NODE_PREFIX}${porchId}`
}
