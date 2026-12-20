import { withSidesAgainstWalls, type Project, type Roof } from '../../../core'

/** The roofs with their sides along a taller wall set against it, and how many sides that changed. */
export interface RoofsAgainstWalls {
  readonly roofs: Roof[]
  readonly sideCount: number
}

function sidesChanged(before: Roof, after: Roof): number {
  const kindBefore = new Map(before.outline.map((edge) => [edge.id, edge.kind]))
  return after.outline.filter((edge) => edge.kind !== kindBefore.get(edge.id)).length
}

/** The one place every way of placing a roof sets its sides along a taller wall against it. */
export function roofsAgainstWalls(
  project: Project,
  floorId: string,
  roofs: readonly Roof[],
): RoofsAgainstWalls {
  const set = roofs.map((roof) => withSidesAgainstWalls(project, floorId, roof))
  const sideCount = set.reduce(
    (total, roof, index) => total + sidesChanged(roofs[index] as Roof, roof),
    0,
  )
  return { roofs: set, sideCount }
}
