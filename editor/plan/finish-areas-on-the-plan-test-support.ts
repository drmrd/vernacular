// The live plan of the partitioned house, with finish regions added to its west room or to the
// outside of its story.

import { act } from '@testing-library/react'
import {
  addFinishRegion,
  finishRegionRef,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { houseProject } from '../../core/bay/bay-house-test-support'
import { roomNodeAt } from '../../core/commands/testing/room-finish-fixtures'
import type { NewFinishRegion } from '../../core/commands/handlers/finish-region-commands'
import type { FinishRegionPart } from '../../core/model/finish-regions'
import {
  alongSpans,
  atCenter,
  bandPart,
  fromBottom,
  fromTop,
} from '../../core/scene/finish-region-covers-test-support'
import { HALF_WALL_MM, MID } from './cladding-on-the-plan-test-support'
import { mountCladPlan } from './live-cladding-test-support'
import { WEST_POINT, partitionedFloor } from './room-walls-on-the-plan-test-support'
import { DEFAULT_PLAN_SCALE } from './viewport'

export type AreaPlan = ReturnType<typeof mountCladPlan>

export const mountPartitionedPlan = (): AreaPlan => mountCladPlan(houseProject(partitionedFloor()))

/** A band on every face of the scope between two heights above the floor. */
export const bandBetween = (bottomMm: number, topMm: number): FinishRegionPart =>
  bandPart({ bottom: fromBottom(bottomMm), top: fromBottom(topMm) })

const WAINSCOT_TOP_MM = 900
const FRIEZE_DEPTH_MM = 450
export const WAINSCOT = bandBetween(0, WAINSCOT_TOP_MM)
export const FRIEZE = bandPart({ bottom: fromTop(FRIEZE_DEPTH_MM), top: fromTop(0) })

const HALF_PANEL_MM = 600

/** A panel 1200 mm wide in the middle of the south wall of the west room, floor to top. */
export const ACCENT_PANEL = bandPart({
  run: alongSpans({
    wallId: 'south',
    side: 'left',
    from: atCenter(-HALF_PANEL_MM),
    to: atCenter(HALF_PANEL_MM),
  }),
  bottom: fromBottom(0),
  top: fromTop(0),
})

// The south wall of the west room is seen from 75 to 3925 mm, so the panel runs from 1400 to 2600.
/** Places 20 mm to each side of both ends of the accent panel, `off` from the wall's center line. */
function besidePanelEnds(off: number) {
  return {
    beforePanel: { x: 1380, y: off },
    panelWestEnd: { x: 1420, y: off },
    panelEastEnd: { x: 2580, y: off },
    pastPanel: { x: 2620, y: off },
  }
}

// An active mark lies from 4.25 to 6.25 px off its face.
const MARK_MIDDLE_PX = 5.25

export const STRIPS_BY_PANEL = besidePanelEnds(MID)
export const MARKS_BY_PANEL = besidePanelEnds(HALF_WALL_MM + MARK_MIDDLE_PX / DEFAULT_PLAN_SCALE)

export interface AreaChoice {
  readonly part: FinishRegionPart
  /** Left out for an area with no finish yet. */
  readonly treatment?: SurfaceTreatment
}

export function send(
  plan: AreaPlan,
  command: Parameters<AreaPlan['session']['dispatch']>[0],
): void {
  act(() => {
    plan.session.dispatch(command)
  })
}

function addArea(plan: AreaPlan, target: NewFinishRegion['target'], choice: AreaChoice) {
  const { part, treatment } = choice
  const id = `area-${plan.session.getProject().finishRegions?.length ?? 0}`
  send(plan, addFinishRegion({ id, parts: [part], target }, treatment))
  const added = plan.session.getProject().finishRegions?.find((region) => region.id === id)
  if (added === undefined) throw new Error('the area was not added')
  return { id, ref: finishRegionRef(added) }
}

export function addRoomArea(plan: AreaPlan, choice: AreaChoice): { id: string; ref: SurfaceRef } {
  const room = roomNodeAt(plan.session.getProject(), WEST_POINT, 'ground')
  return addArea(plan, { kind: 'room', room }, choice)
}

export function addOutsideArea(plan: AreaPlan, choice: AreaChoice) {
  return addArea(plan, { kind: 'story-exterior', floorId: 'ground' }, choice)
}
