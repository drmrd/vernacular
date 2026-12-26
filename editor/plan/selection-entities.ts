import { DIMENSION_NODE_PREFIX, WALL_NODE_PREFIX } from '../../core'

const TRANSFORMABLE_NODE_PREFIXES = [WALL_NODE_PREFIX, DIMENSION_NODE_PREFIX]

/** Selected node ids that the rotate control can actually turn. */
export function transformableEntityIds(selectedIds: Iterable<string>): string[] {
  const ids: string[] = []
  for (const id of selectedIds) {
    const prefix = TRANSFORMABLE_NODE_PREFIXES.find((candidate) => id.startsWith(candidate))
    if (prefix !== undefined) {
      ids.push(id.slice(prefix.length))
    }
  }
  return ids
}
