import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { rectangleOutline } from '../geometry/turned-outlines'
import { dot, shift, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import { heightPlaneAt } from '../roof/roof-hidden-regions'
import type { WallCover } from '../roof/wall-cover'
import type { OpeningFillExtent } from './opening-fill'
import {
  faceAndFrontOf,
  openingStoneOutline,
  type OpeningStone,
  type OpeningStoneSite,
  type RoofOverStone,
} from './opening-stone-boxes'
import type { OpeningSceneNode, WallSceneNode } from './scene-graph'
import { wallHeight } from './wall-height'
import { planeOf, wallTopOver } from './wall-top'
import { passesOver } from './wall-top-cut'

/** The rectangle on plan of a wall under the two extents, the one along it and the one across it. */
function groundOnWall(
  node: OpeningSceneNode,
  along: OpeningFillExtent,
  across: OpeningFillExtent,
): Point[] {
  const middleOnCenterline = shift(node.center, node.along, (along.min + along.max) / 2)
  const middle = shift(middleOnCenterline, node.normal, (across.min + across.max) / 2)
  return rectangleOutline(middle, node.along, {
    along: along.max - along.min,
    across: across.max - across.min,
  })
}

/** The ground behind a stone: as far into the wall from its face as the stone stands out from it. */
function groundBehind(
  node: OpeningSceneNode,
  along: OpeningFillExtent,
  [faceMm, frontMm]: readonly [number, number],
): Point[] {
  const backMm = faceMm - (frontMm - faceMm)
  return groundOnWall(node, along, {
    min: Math.min(faceMm, backMm),
    max: Math.max(faceMm, backMm),
  })
}

/** The ground of the wall behind a stone, from one face of the wall to the other. */
function wallBehind(node: OpeningSceneNode, along: OpeningFillExtent): Point[] {
  const halfMm = node.hostThickness / 2
  return groundOnWall(node, along, { min: -halfMm, max: halfMm })
}

type StoneOnPlan = Pick<OpeningStone, 'along' | 'across'>

/** The height of a roof at a place along the wall, from the center of the opening. */
interface RoofHeight {
  alongMm: number
  height: number
}

function alongFromCenter(node: OpeningSceneNode, point: Point): number {
  return dot(subtract(point, node.center), node.along)
}

/**
 * The heights over a stone of the cut behind it, a list for each part of the cut. The cut ends at
 * the face of the wall, and a stone stands out from it, so each piece of the cut goes on over the
 * stone in its own plane.
 */
function cutHeightsOver(
  node: OpeningSceneNode,
  { along, across }: StoneOnPlan,
  { wall, topCut }: { wall: WallSceneNode; topCut: WallCover },
): RoofHeight[][] {
  const faceAndFront = faceAndFrontOf(across)
  const parts = wallTopOver(groundBehind(node, along, faceAndFront), wallHeight(wall), topCut)
  return parts.map((part) => {
    const plane = planeOf(part, part[0]!)
    return part.flatMap((corner) => {
      const acrossMm = dot(subtract(corner, node.center), node.normal)
      return faceAndFront.map((mm) => ({
        alongMm: alongFromCenter(node, corner),
        height: heightPlaneAt(plane, shift(corner, node.normal, mm - acrossMm)),
      }))
    })
  })
}

/**
 * Roofing that clears the top of a stone by no more than this counts as lying on it. An eave that is
 * a little out of square with its wall rises this slowly over a stone, and a line so close under the
 * roofing shows through it.
 */
const CLEAR_OF_ROOFING_MM = 5

/**
 * The places along the wall that bound the stretch where a part of the roofing is no higher than the
 * limit: its corners up to there, and where its plane reaches the limit between two corners.
 */
function boundsUpTo(limitMm: number, part: readonly RoofHeight[]): number[] {
  const under = part.filter(({ height }) => height <= limitMm)
  const over = part.filter(({ height }) => height > limitMm)
  const crossings = under.flatMap((low) =>
    over.map((high) => {
      const share = (limitMm - low.height) / (high.height - low.height)
      return low.alongMm + share * (high.alongMm - low.alongMm)
    }),
  )
  return [...under.map(({ alongMm }) => alongMm), ...crossings]
}

/** The stretch along the wall where each part of the roofing is no higher than the limit. */
function stretchesUpTo(limitMm: number, parts: readonly RoofHeight[][]): OpeningFillExtent[] {
  return parts.flatMap((part) => {
    const places = boundsUpTo(limitMm, part)
    return places.length === 0 ? [] : [{ min: Math.min(...places), max: Math.max(...places) }]
  })
}

/**
 * The lowest of the heights of the roofing, and where each part of it is about that low: up to where
 * it comes to clear that height. A part at the flat top of the wall is no roofing.
 */
function lowestOf(parts: readonly RoofHeight[][], flatTopMm: number): RoofOverStone {
  const roofing = parts.filter((part) => part.some(({ height }) => height < flatTopMm))
  const lowestMm = Math.min(...roofing.flat().map(({ height }) => height))
  return {
    lowestMm,
    lowestAlong: stretchesUpTo(lowestMm + CLEAR_OF_ROOFING_MM, roofing),
    stretchesBelow: (heightMm) =>
      stretchesUpTo(
        heightMm,
        roofing.filter((part) =>
          part.some(({ height }) => heightMm - height > LENGTH_TOLERANCE_MM),
        ),
      ),
  }
}

/**
 * How low the roofs that pass over the wall behind a stone are over the stone, or undefined where no
 * roof over the wall goes below the flat top. A roof that only ends against the wall there does not
 * count, even where it passes over another part of the wall. A roof that starts at the outer face of
 * the wall cuts nothing from it, and the floor of a box gutter can lie wholly outside it, so the
 * roofing over the stone itself counts beside the cut.
 */
export function roofOverStones(
  node: OpeningSceneNode,
  wall: WallSceneNode,
): OpeningStoneSite['roofOver'] {
  const { topCut = [], roofBelowTop = [] } = wall
  if (topCut.length === 0 && roofBelowTop.length === 0) return undefined
  return (stone) => {
    const ground = wallBehind(node, stone.along)
    const overWall = roofBelowTop.filter((roof) => passesOver(roof, ground)).flat()
    const flatTopMm = wallHeight(wall)
    const overStone = wallTopOver(openingStoneOutline(node, stone), flatTopMm, overWall)
    const parts = [
      ...cutHeightsOver(node, stone, { wall, topCut }),
      ...overStone.map((part) =>
        part.map((corner) => ({ alongMm: alongFromCenter(node, corner), height: corner.height })),
      ),
    ]
    return lowestOf(parts, flatTopMm)
  }
}
