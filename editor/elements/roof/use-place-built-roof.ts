import { addRoofs, resolvePeriod, roofPresetFor, ROOF_KIND_ID, type Point } from '../../../core'
import { useEditorSession, useSelection } from '../../../bridge'
import type { RectangleCorners } from '../../plan/rectangle-corners'
import { isRoofCoveredOnFloor } from './roof-covered-on-floor'
import type { RoofRequest } from './roof-request'
import { roofPlacedSentence } from './roof-tool-messages'
import { roofsAgainstWalls } from './roofs-against-walls'

export type PlaceBuiltRoof = (request: RoofRequest, floorId: string) => void

/** Shows why no roof is placed, and keeps the request's outline drawn when it has one. */
function showRefusal(corners: RectangleCorners, notice: string, outline?: readonly Point[]): void {
  corners.show({ notice, ...(outline ? { outline: [...outline] } : {}) })
}

/** Places the roof the request builds from the period's starting values, or shows why it cannot. */
export function usePlaceBuiltRoof(corners: RectangleCorners): PlaceBuiltRoof {
  const session = useEditorSession()
  const selection = useSelection()
  return ({ build, coveredNotice, outline }, targetFloorId) => {
    const project = session.getProject()
    const built = build(roofPresetFor(resolvePeriod(project, targetFloorId)))
    if ('notice' in built) {
      showRefusal(corners, built.notice, outline)
      return
    }
    const { roof } = built
    const placed = roofsAgainstWalls(project, targetFloorId, [roof])
    if (placed.roofs.some((set) => isRoofCoveredOnFloor(project, targetFloorId, set))) {
      showRefusal(corners, coveredNotice, outline)
      return
    }
    session.dispatch(addRoofs(targetFloorId, placed.roofs))
    selection.setSelection([{ kind: ROOF_KIND_ID, id: roof.id }])
    corners.drop({ announcement: roofPlacedSentence(placed.sideCount), transient: true })
  }
}
