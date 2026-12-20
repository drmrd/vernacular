import { requireRule } from '../../model/require-rule'
import type { Floor, Project } from '../../model/types'

export function requireFloor(state: Project, floorId: string): Floor {
  const floor = state.floors.find((candidate) => candidate.id === floorId)
  requireRule(floor !== undefined, 'floor/missing', `Floor ${floorId} does not exist`)
  return floor as Floor
}
