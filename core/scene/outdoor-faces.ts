import type { FloorPlanGeometry } from '../topology/floor-plan-geometry'
import { edgesByWallId } from '../topology/wall-face-records'
import { joinedPieces, roofedRoomBeside, roofedRoomFinder, wallPieces } from './wall-pieces'

/** A stretch of one side of a wall that stands in the weather. */
export interface OutdoorFace {
  /** As a `wall-face` ref takes it, with no `wall:` prefix. */
  wallId: string
  side: 'left' | 'right'
  /** Along the wall from its start, in millimeters. */
  fromMm: number
  toMm: number
}

/** A place on one side of a wall, measured along the wall from its start. */
interface WallSidePlace {
  wallId: string
  side: 'left' | 'right'
  alongMm: number
}

/** The face that holds a place on a side of a wall; both ends of a face count as on it. */
export function wallFaceAt<Face extends OutdoorFace>(
  faces: readonly Face[],
  { wallId, side, alongMm }: WallSidePlace,
): Face | undefined {
  return faces.find(
    (face) =>
      face.wallId === wallId &&
      face.side === side &&
      face.fromMm <= alongMm &&
      alongMm <= face.toMm,
  )
}

/** The outdoor face that holds a place on a side of a wall. */
export function outdoorFaceAt(
  faces: readonly OutdoorFace[],
  place: WallSidePlace,
): OutdoorFace | undefined {
  return wallFaceAt(faces, place)
}

/** The stretches of the wall sides of a story that stand in the weather, in wall order. */
export function outdoorFaces(geometry: FloorPlanGeometry): OutdoorFace[] {
  const edgesOfWall = edgesByWallId(geometry.network.edges)
  const roofedRoomAt = roofedRoomFinder(geometry)
  return geometry.network.walls.flatMap((wall) => {
    const pieces = wallPieces(geometry, wall, edgesOfWall.get(wall.id) ?? [])
    return (['left', 'right'] as const).flatMap((side) =>
      joinedPieces(
        pieces.filter((piece) => roofedRoomBeside(piece, side, roofedRoomAt) === undefined),
      ).map(({ fromMm, toMm }) => ({
        wallId: wall.id,
        side,
        fromMm,
        toMm,
      })),
    )
  })
}
