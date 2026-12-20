import {
  addRoofs,
  rectangleRoof,
  resolvePeriod,
  roofPresetFor,
  ROOF_KIND_ID,
  type Roof,
  type RoofRectangle,
  type RoofStartingValues,
} from '../../../core'
import { useEditorSession, useSelection } from '../../../bridge'
import type { RectangleCorners } from '../../plan/rectangle-corners'
import { isRoofCoveredOnFloor } from './roof-covered-on-floor'
import {
  COVERED_RECTANGLE_SENTENCE,
  RECTANGLE_REFUSAL_SENTENCE,
  ROOF_PLACED_SENTENCE,
} from './roof-tool-messages'

/** The roof a builder makes, or the sentence for why it makes none. */
export type RoofBuildResult = { readonly roof: Roof } | { readonly notice: string }

/** What to place: how to build the roof, and the sentence for when roofs already hide it. */
export interface RoofRequest {
  readonly build: (values: RoofStartingValues) => RoofBuildResult
  readonly coveredNotice: string
}

export type PlaceBuiltRoof = (request: RoofRequest, floorId: string) => void

/** The request for a hip roof on the rectangle. */
export function roofOnRectangle(rectangle: RoofRectangle): RoofRequest {
  return {
    build: (values) => {
      const roof = rectangleRoof(rectangle, values)
      return roof === undefined ? { notice: RECTANGLE_REFUSAL_SENTENCE } : { roof }
    },
    coveredNotice: COVERED_RECTANGLE_SENTENCE,
  }
}

/** Places the roof the request builds from the period's starting values, or shows why it cannot. */
export function usePlaceBuiltRoof(corners: RectangleCorners): PlaceBuiltRoof {
  const session = useEditorSession()
  const selection = useSelection()
  return ({ build, coveredNotice }, targetFloorId) => {
    const project = session.getProject()
    const built = build(roofPresetFor(resolvePeriod(project, targetFloorId)))
    if ('notice' in built) {
      corners.show({ notice: built.notice })
      return
    }
    const { roof } = built
    if (isRoofCoveredOnFloor(project, targetFloorId, roof)) {
      corners.show({ notice: coveredNotice })
      return
    }
    session.dispatch(addRoofs(targetFloorId, [roof]))
    selection.setSelection([{ kind: ROOF_KIND_ID, id: roof.id }])
    corners.drop({ announcement: ROOF_PLACED_SENTENCE, transient: true })
  }
}
