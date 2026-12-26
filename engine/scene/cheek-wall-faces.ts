import { leftNormal, type PorchCheekWall, type RoofPoint } from '../../core'

import { reversedVertexOrder, roofQuadPositions } from './geometry-utils'
import { planSurfaceUvs, wallFaceUvs } from './surface-uvs'
import type { PrismFaces, Sheet } from './upright-sheets'

/** The points of a top line, each brought down to `bottom`. */
function broughtDown(line: RoofPoint[], bottom: number): RoofPoint[] {
  return line.map((point) => ({ ...point, height: bottom }))
}

/** The upright sheet from `bottom` up to the line `from` to `to`, facing the right of that direction. */
function sheetUpTo(from: RoofPoint, to: RoofPoint, bottom: number): Sheet {
  return {
    positions: roofQuadPositions([
      { ...from, height: bottom },
      { ...to, height: bottom },
      to,
      from,
    ]),
    outwardNormal: leftNormal(to, from),
  }
}

/** One upward quad between the two lines for each pair of neighbors along them. */
function stripBetween(startLine: RoofPoint[], endLine: RoofPoint[]): number[] {
  return startLine
    .slice(1)
    .flatMap((next, index) =>
      roofQuadPositions([startLine[index]!, next, endLine[index + 1]!, endLine[index]!]),
    )
}

/** The faces of a cheek wall: its top, its two long faces, its ends, and its underside. */
export function cheekWallFaces({ startFace, endFace, bottom }: PorchCheekWall): PrismFaces {
  // Out along one face and back along the other is counterclockwise, so every sheet faces outward.
  const rim = [...startFace, ...[...endFace].reverse()]
  const sheets = rim.map((from, index) => sheetUpTo(from, rim[(index + 1) % rim.length]!, bottom))
  const top = stripBetween(startFace, endFace)
  // The underside is split where the long faces are, so that the wall closes.
  const underside = reversedVertexOrder(
    stripBetween(broughtDown(startFace, bottom), broughtDown(endFace, bottom)),
  )
  return {
    positions: [...sheets.flatMap((sheet) => sheet.positions), ...top, ...underside],
    uvsFor: (placement) => [
      ...sheets.flatMap((sheet) => wallFaceUvs(sheet.positions, sheet.outwardNormal, placement)),
      ...planSurfaceUvs(top, 'up', placement),
      ...planSurfaceUvs(underside, 'down', placement),
    ],
  }
}
