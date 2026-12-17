import { pointInPolygon } from '../geometry/polygon'
import { createChimney } from '../model/factories'
import type { Chimney, Point, Project } from '../model/types'
import { chimneyFootprintCorners } from './chimney-footprint'

// Footprint queries need no identity; a fixed id avoids minting a UUID per pointer move.
const FOOTPRINT_PROBE_ID = 'footprint-probe'

export type ChimneyPlacementRefusal = 'no-floor' | 'occupied'

export type ChimneyPlacement =
  | { readonly chimney: Chimney }
  | { readonly refusal: ChimneyPlacementRefusal }

/** The default stack centered on `position` with `floorId` as its base floor, or why not. */
export function chimneyPlacement(
  project: Project,
  floorId: string,
  position: Point,
): ChimneyPlacement {
  if (!project.floors.some((floor) => floor.id === floorId)) return { refusal: 'no-floor' }
  const occupied = (project.chimneys ?? []).some((existing) =>
    pointInPolygon(position, chimneyFootprintCorners(existing)),
  )
  if (occupied) return { refusal: 'occupied' }
  return { chimney: defaultStackAt(position, floorId, globalThis.crypto.randomUUID()) }
}

/** The footprint corners of the stack `chimneyPlacement` builds at `position`. */
export function placedChimneyFootprint(position: Point): [Point, Point, Point, Point] {
  return chimneyFootprintCorners(defaultStackAt(position, FOOTPRINT_PROBE_ID, FOOTPRINT_PROBE_ID))
}

function defaultStackAt(position: Point, baseFloorId: string, id: string): Chimney {
  return createChimney({ position, baseFloorId, id })
}
