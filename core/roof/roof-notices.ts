import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { GableEndWall } from './gable-end-walls'
import type { RoofGeometry } from './roof-geometry'

function risesAbovePlate(wall: GableEndWall, plateHeight: number): boolean {
  return wall.pieces.some(
    (piece) =>
      piece.bottomAtFrom > plateHeight + LENGTH_TOLERANCE_MM ||
      piece.bottomAtTo > plateHeight + LENGTH_TOLERANCE_MM,
  )
}

/** The gable edges whose wall rises out of another roof (section 12.4), by edge id. */
export function gableEdgesAboveAnotherRoof(geometry: RoofGeometry): string[] {
  const edgeIds = geometry.gableEndWalls
    .filter((wall) => risesAbovePlate(wall, geometry.plateHeight))
    .map((wall) => wall.edgeId)
  return [...new Set(edgeIds)]
}
