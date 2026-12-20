import type { Floor, Project } from '../model/types'
import { deriveFloorPlanGeometry } from './floor-plan-geometry'
import type { PlanRoom } from './wall-face-records'

/** The rooms of a floor inside its drawn walls, as they are with no bay. */
export function roomsInsideDrawnWalls(project: Project, floor: Floor): readonly PlanRoom[] {
  return deriveFloorPlanGeometry({ ...floor, bays: [] }, { records: project.roomRecords }).rooms
}
