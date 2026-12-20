import type { Point, Porch } from '../../../core'
import { frontPorch } from './porch-steps-test-support'

/** The y of the near side of `porchStandingInTheHouse`: 600 mm past the face of the front wall. */
export const NEAR_SIDE_INSIDE_MM = 500
const FACE_MM = -100

/** The middle of the near side of `porchStandingInTheHouse`, the side that was against the wall. */
export const NEAR_SIDE_HANDLE: Point = { x: 4000, y: NEAR_SIDE_INSIDE_MM }

/**
 * The front porch of the invented story with its near side moved 600 mm into the house, as an older
 * file or a wall moved later can leave a porch. The side is open, and the porch is 3000 mm deep.
 */
export function porchStandingInTheHouse(): Porch {
  const porch = frontPorch()
  return {
    ...porch,
    outline: porch.outline.map((edge) =>
      Math.round(edge.start.y) === FACE_MM
        ? { ...edge, kind: 'open', start: { x: edge.start.x, y: NEAR_SIDE_INSIDE_MM } }
        : edge,
    ),
  }
}

/** The y of the near and far sides of the stored porch, in whole millimeters, near side first. */
export function nearAndFarY(porch: Porch): [number, number] {
  const ys = porch.outline.map((edge) => Math.round(edge.start.y))
  return [Math.max(...ys), Math.min(...ys)]
}
