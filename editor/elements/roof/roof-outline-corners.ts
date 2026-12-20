import {
  distance,
  outlineRoof,
  type Point,
  type Roof,
  type RoofStartingValues,
} from '../../../core'
import type { RectangleCorner } from '../../plan/rectangle-corners'
import { COVERED_OUTLINE_SENTENCE, outlineRefusalSentence } from './roof-tool-messages'

/** A press at the first or the last corner, within the radius, closes the outline. */
export function closesOutline(
  corners: readonly RectangleCorner[],
  point: Point,
  radius: number,
): boolean {
  return [corners[0], corners.at(-1)].some(
    (corner) => corner !== undefined && distance(corner.point, point) <= radius,
  )
}

/** The outline through the corners to the pointer, or undefined before the first corner exists. */
export function previewOutline(
  corners: readonly RectangleCorner[],
  pointer: Point,
): Point[] | undefined {
  return corners.length === 0 ? undefined : [...corners.map((corner) => corner.point), pointer]
}

/** A roof to place with its sentence for being hidden by roofs, or the sentence for why none fits. */
export type BuiltRoof =
  | { readonly roof: Roof; readonly coveredNotice: string }
  | { readonly notice: string }

/** The hip roof on the corners, or the sentence for why the corners make none. */
export function roofOnOutline(corners: readonly Point[], values: RoofStartingValues): BuiltRoof {
  const outline = outlineRoof(corners, values)
  return 'roof' in outline
    ? { roof: outline.roof, coveredNotice: COVERED_OUTLINE_SENTENCE }
    : { notice: outlineRefusalSentence(outline.refusal) }
}
