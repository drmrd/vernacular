import { distance, formatAdaptiveLength, formatArea, pathEnd, pathStart } from '../../core'
import type { ElementSceneNode, Point, UnitPreferences } from '../../core'
import { isSelectableSceneNode } from './overlay-anchor'

/** A trailing clause naming a room's interior voids, empty when it has none. */
function interiorVoidClause(holes: Point[][] | undefined): string {
  const count = holes?.length ?? 0
  if (count === 0) {
    return ''
  }
  return count === 1 ? ', with an interior void' : `, with ${count} interior voids`
}

/** ", 3000 mm" for a wall; `null` for a node with no measure to read. */
export function measureClause(node: ElementSceneNode, preferences: UnitPreferences): string | null {
  if (!isSelectableSceneNode(node)) {
    return null
  }
  switch (node.kind) {
    case 'wall': {
      const length = distance(pathStart(node.path), pathEnd(node.path))
      return `, ${formatAdaptiveLength(length, preferences)}`
    }
    case 'room':
      return `, ${formatArea(node.area, preferences)}${interiorVoidClause(node.holes)}`
    case 'opening':
      return `, ${formatAdaptiveLength(node.width, preferences)} wide`
    case 'dimension':
      return `, ${formatAdaptiveLength(node.length, preferences)}`
  }
}
