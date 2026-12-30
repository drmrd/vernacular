import {
  distance,
  finishRegionRef,
  isSameFace,
  surfaceKey,
  wallFaceCovers,
  type FacePolygon,
  type FinishRegion,
  type FinishRegionInput,
  type OpeningSceneNode,
  type Point,
  type WallFaceId,
} from '../../core'
import type { FaceRectangle } from './face-diagram-geometry'
import { seenFromLeftMm } from './face-side-words'

/** What the diagram of a face shows behind the edited part, as a person who faces the wall sees it. */
export interface FaceBackdrop {
  openings: readonly FaceRectangle[]
  /** The pieces of the other areas that have a finish. */
  others: readonly FacePolygon[]
}

interface FacesOfScope {
  /** The visible extent of a wall side along its wall. */
  extentOf: (face: WallFaceId) => { fromMm: number; toMm: number } | undefined
  openings: readonly OpeningSceneNode[]
}

/** A distance along the wall of a face as a distance from the left edge of its drawing. */
type PlaceOnFace = (alongMm: number) => number

/** An opening as a rectangle on the drawing of its wall face. */
function openingOnFace(
  { center, width, height, sillHeight }: OpeningSceneNode,
  wallStart: Point,
  placeMm: PlaceOnFace,
): FaceRectangle {
  const middleMm = placeMm(distance(wallStart, center))
  return {
    fromMm: middleMm - width / 2,
    toMm: middleMm + width / 2,
    bottomMm: sillHeight,
    topMm: sillHeight + height,
  }
}

/** The pieces of a face that other areas cover, as distances along its wall. */
function piecesOfOthers(
  covers: ReturnType<typeof wallFaceCovers>,
  face: WallFaceId,
  ownKey: string,
): FacePolygon[] {
  return covers
    .filter((covered) => isSameFace(covered, face))
    .flatMap((covered) => covered.covers)
    .filter(({ surface }) => surfaceKey(surface) !== ownKey)
    .flatMap(({ pieces }) => pieces)
}

/** The backdrop of each face for the diagram of an area, or none for a face outside the scope. */
export function faceBackdrops(input: FinishRegionInput, { extentOf, openings }: FacesOfScope) {
  const covers = wallFaceCovers(input)
  const pathOf = new Map(input.geometry.network.walls.map(({ id, path }) => [id, path]))
  return (region: FinishRegion) => {
    const ownKey = surfaceKey(finishRegionRef(region))
    return (face: WallFaceId): FaceBackdrop | undefined => {
      const extent = extentOf(face)
      const path = pathOf.get(face.wallId)
      if (extent === undefined || path === undefined) return undefined
      const placeMm: PlaceOnFace = (alongMm) => seenFromLeftMm(face.side, extent, alongMm)
      return {
        openings: openings
          .filter(({ hostWallId }) => hostWallId === face.wallId)
          .map((opening) => openingOnFace(opening, path.start, placeMm)),
        others: piecesOfOthers(covers, face, ownKey).map((piece) =>
          piece.map(({ x, y }) => ({ x: placeMm(x), y })),
        ),
      }
    }
  }
}
