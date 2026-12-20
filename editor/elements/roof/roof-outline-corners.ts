import { distance, outlineRoof, type Point, type RoofStartingValues } from '../../../core'
import type { RectangleCorner } from '../../plan/rectangle-corners'
import { outlineRefusalSentence } from './roof-tool-messages'
import type { RoofBuildResult } from './use-place-built-roof'

/** The first or the last corner when it lies within the radius of the point, which closes the outline. */
export function closingCorner(
  corners: readonly RectangleCorner[],
  point: Point,
  radius: number,
): RectangleCorner | undefined {
  return [corners[0], corners.at(-1)].find(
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

/** The hip roof on the corners, or the sentence for why the corners make none. */
export function roofOnOutline(
  corners: readonly Point[],
  values: RoofStartingValues,
): RoofBuildResult {
  const outline = outlineRoof(corners, values)
  return 'roof' in outline
    ? { roof: outline.roof }
    : { notice: outlineRefusalSentence(outline.refusal) }
}
