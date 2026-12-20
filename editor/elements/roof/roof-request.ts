import {
  outlineRoof,
  rectangleRoof,
  roofRectangleCorners,
  type Point,
  type Roof,
  type RoofRectangle,
  type RoofStartingValues,
} from '../../../core'
import {
  COVERED_OUTLINE_SENTENCE,
  COVERED_RECTANGLE_SENTENCE,
  outlineRefusalSentence,
  RECTANGLE_REFUSAL_SENTENCE,
} from './roof-tool-messages'

/** The roof a request builds, or the sentence for why it builds none. */
type RoofBuildResult = { readonly roof: Roof } | { readonly notice: string }

/** What to place: how to build the roof, and the sentence for when roofs already hide it. */
export interface RoofRequest {
  readonly build: (values: RoofStartingValues) => RoofBuildResult
  readonly coveredNotice: string
  /** The outline to keep drawn when the roof is refused. */
  readonly outline?: readonly Point[]
}

/** The request for a hip roof on the rectangle. */
export function rectangleRoofRequest(rectangle: RoofRectangle): RoofRequest {
  return {
    build: (values) => {
      const roof = rectangleRoof(rectangle, values)
      return roof === undefined ? { notice: RECTANGLE_REFUSAL_SENTENCE } : { roof }
    },
    coveredNotice: COVERED_RECTANGLE_SENTENCE,
    outline: roofRectangleCorners(rectangle),
  }
}

/** The request for a hip roof on the corners, whose outline the closing point ends. */
export function outlineRoofRequest(corners: readonly Point[], closingPoint: Point): RoofRequest {
  return {
    build: (values) => {
      const result = outlineRoof(corners, values)
      return 'roof' in result ? result : { notice: outlineRefusalSentence(result.refusal) }
    },
    coveredNotice: COVERED_OUTLINE_SENTENCE,
    outline: [...corners, closingPoint],
  }
}
