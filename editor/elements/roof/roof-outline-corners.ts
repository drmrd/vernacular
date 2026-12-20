import {
  distance,
  outlineRoof,
  type Point,
  type Roof,
  type RoofStartingValues,
} from '../../../core'
import type { RectangleCorner } from '../../plan/rectangle-corners'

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

/** The hip roof on the corners, or undefined when the corners make none. */
export function roofOnOutline(
  corners: readonly Point[],
  values: RoofStartingValues,
): Roof | undefined {
  const outline = outlineRoof(corners, values)
  return 'roof' in outline ? outline.roof : undefined
}
