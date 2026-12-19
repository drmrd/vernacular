import { resolvePeriod } from '../architecture-era/resolve-period'
import { clipConvexPolygon, halfPlaneLeftOf } from '../geometry/convex-clip'
import { polygonArea } from '../geometry/polygon'
import { JOIN_DISTANCE_MM } from '../geometry/tolerance'
import type { Porch } from '../model/porch'
import type { Floor, Point, Project } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import { edgeLength } from './porch-flight-span'
import { acceptedPorch } from './porch-rules'
import { startingPorch } from './starting-porch'

export type PorchPlacementRefusal = 'no-floor' | 'no-porch-fits' | 'inside-the-house'

export type PorchPlacement = { readonly porch: Porch } | { readonly refusal: PorchPlacementRefusal }

function builtPorch(project: Project, floor: Floor, corners: readonly Point[]): Porch | undefined {
  try {
    return startingPorch({
      id: globalThis.crypto.randomUUID(),
      corners,
      walls: floor.walls,
      period: resolvePeriod(project, floor.id),
    })
  } catch {
    return undefined
  }
}

/** Whether the porch overlaps a room's outer outline by more than a strip as deep as a join. */
function standsInsideTheHouse(project: Project, floor: Floor, porch: Porch): boolean {
  const halfPlanes = porch.outline.map((edge, index) =>
    halfPlaneLeftOf(edge.start, (porch.outline[(index + 1) % porch.outline.length] ?? edge).start),
  )
  const longestSide = Math.max(...porch.outline.map((edge) => edgeLength(porch.outline, edge)))
  const rooms = deriveFloorPlanGeometry(floor, { records: project.roomRecords }).rooms
  return rooms.some((room) => {
    const overlap = halfPlanes.reduce<Point[]>(
      (clipped, halfPlane) => clipConvexPolygon(clipped, halfPlane),
      room.outerPolygon,
    )
    return polygonArea(overlap) > JOIN_DISTANCE_MM * longestSide
  })
}

/**
 * The porch that a drawn outline places on a floor, with the floor's effective period, or the
 * reason none fits. The corners are any convex loop; the caller decides how they were drawn.
 */
export function porchPlacement(
  project: Project,
  floorId: string,
  corners: readonly Point[],
): PorchPlacement {
  const floor = project.floors.find((candidate) => candidate.id === floorId)
  if (floor === undefined) return { refusal: 'no-floor' }
  const porch = builtPorch(project, floor, corners)
  if (porch === undefined) return { refusal: 'no-porch-fits' }
  if (standsInsideTheHouse(project, floor, porch)) return { refusal: 'inside-the-house' }
  const accepted = acceptedPorch(porch)
  return accepted === undefined ? { refusal: 'no-porch-fits' } : { porch: accepted }
}
