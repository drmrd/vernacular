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
  type WallFaceId,
} from '../../core'
import type { FaceRectangle } from './face-diagram-geometry'
import { runsLeftToRight } from './face-side-words'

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
      const seenMm = (alongMm: number): number =>
        runsLeftToRight(face.side) ? alongMm - extent.fromMm : extent.toMm - alongMm
      return {
        openings: openings
          .filter(({ hostWallId }) => hostWallId === face.wallId)
          .map(({ center, width, height, sillHeight }) => {
            const middleMm = seenMm(distance(path.start, center))
            return {
              fromMm: middleMm - width / 2,
              toMm: middleMm + width / 2,
              bottomMm: sillHeight,
              topMm: sillHeight + height,
            }
          }),
        others: covers
          .filter((covered) => isSameFace(covered, face))
          .flatMap((covered) => covered.covers)
          .filter(({ surface }) => surfaceKey(surface) !== ownKey)
          .flatMap(({ pieces }) => pieces)
          .map((piece) => piece.map(({ x, y }) => ({ x: seenMm(x), y }))),
      }
    }
  }
}
