import { createChimney } from '../model/factories'
import type { Chimney, Point, Project } from '../model/types'
import { chimneyFootprintCorners } from './chimney-footprint'
import { cutsIntoAnotherStack } from './chimney-overlap'
import type { ChimneyPose } from './chimney-pose'

// Footprint queries need no identity; a fixed id avoids minting a UUID per pointer move.
const FOOTPRINT_PROBE_ID = 'footprint-probe'

export type ChimneyPlacementRefusal = 'no-floor' | 'occupied'

export type ChimneyPlacement =
  | { readonly chimney: Chimney }
  | { readonly refusal: ChimneyPlacementRefusal }

/** The default stack set at `pose` with `floorId` as its base floor, or why not. */
export function chimneyPlacement(
  project: Project,
  floorId: string,
  pose: ChimneyPose,
): ChimneyPlacement {
  if (!project.floors.some((floor) => floor.id === floorId)) return { refusal: 'no-floor' }
  const chimney = defaultStackAt(pose, floorId, globalThis.crypto.randomUUID())
  return cutsIntoAnotherStack(chimney, project) ? { refusal: 'occupied' } : { chimney }
}

/** The footprint corners of the stack `chimneyPlacement` builds from `pose`. */
export function placedChimneyFootprint(pose: ChimneyPose): [Point, Point, Point, Point] {
  return chimneyFootprintCorners(defaultStackAt(pose, FOOTPRINT_PROBE_ID, FOOTPRINT_PROBE_ID))
}

function defaultStackAt(pose: ChimneyPose, baseFloorId: string, id: string): Chimney {
  return createChimney({ position: pose.position, rotation: pose.rotation, baseFloorId, id })
}
