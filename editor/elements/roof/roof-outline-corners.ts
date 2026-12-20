import { distance, type Point } from '../../../core'
import type { RectangleCorner } from '../../plan/rectangle-corners'

/** The nearer of the first and the last corner within the radius of the point, which closes the outline. */
export function closingCorner(
  corners: readonly RectangleCorner[],
  point: Point,
  radius: number,
): RectangleCorner | undefined {
  return [corners[0], corners.at(-1)]
    .filter((corner) => corner !== undefined)
    .filter((corner) => distance(corner.point, point) <= radius)
    .sort((a, b) => distance(a.point, point) - distance(b.point, point))[0]
}

/** The outline through the corners to the pointer, or undefined before the first corner exists. */
export function previewOutline(
  corners: readonly RectangleCorner[],
  pointer: Point,
): Point[] | undefined {
  return corners.length === 0 ? undefined : [...corners.map((corner) => corner.point), pointer]
}
