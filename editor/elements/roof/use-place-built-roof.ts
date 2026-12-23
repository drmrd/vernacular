import {
  addRoofs,
  repeatsRoofFootprint,
  resolvePeriod,
  roofPresetFor,
  ROOF_KIND_ID,
} from '../../../core'
import { useEditorSession, useSelection } from '../../../bridge'
import type { PlacementResult } from '../../plan/outline-corners'
import type { RoofRequest } from './roof-request'
import { roofPlacedSentence } from './roof-tool-messages'
import { roofsAgainstWalls } from './roofs-against-walls'

export type PlaceBuiltRoof = (request: RoofRequest, floorId: string) => PlacementResult

/** Places the roof the request builds from the period's starting values, or says why it cannot. */
export function usePlaceBuiltRoof(): PlaceBuiltRoof {
  const session = useEditorSession()
  const selection = useSelection()
  return ({ build, coveredNotice }, targetFloorId) => {
    const project = session.getProject()
    const built = build(roofPresetFor(resolvePeriod(project, targetFloorId)))
    if ('notice' in built) return { refusal: built.notice }
    const { roof } = built
    const placed = roofsAgainstWalls(project, targetFloorId, [roof])
    const standing = project.floors.find((floor) => floor.id === targetFloorId)?.roofs ?? []
    if (placed.roofs.some((set) => repeatsRoofFootprint(set, standing))) {
      return { refusal: coveredNotice }
    }
    const outcome = session.dispatch(addRoofs(targetFloorId, placed.roofs))
    if (outcome.status === 'rejected') return { refusal: outcome.rejection.message }
    selection.setSelection([{ kind: ROOF_KIND_ID, id: roof.id }])
    return { placed: roofPlacedSentence(placed.sideCount) }
  }
}
