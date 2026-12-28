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

/**
 * The lowest height over a stone of the cut behind it. The cut ends at the face of the wall, and a
 * stone stands out from it, so each piece of the cut goes on over the stone in its own plane.
 */
function lowestCutOver(
  node: OpeningSceneNode,
  { along, across }: StoneOnPlan,
  { wall, topCut }: { wall: WallSceneNode; topCut: WallCover },
): number {
  const faceAndFront = faceAndFrontOf(across)
  const parts = wallTopOver(groundBehind(node, along, faceAndFront), wallHeight(wall), topCut)
  const heights = parts.flatMap((part) => {
    const plane = planeOf(part, part[0]!)
    return part.flatMap((corner) => {
      const acrossMm = dot(subtract(corner, node.center), node.normal)
      return faceAndFront.map((mm) =>
        heightPlaneAt(plane, shift(corner, node.normal, mm - acrossMm)),
      )
    })
  })
  return Math.min(...heights)
}

/**
 * The lowest height over a stone of the roofs that pass over the wall behind it, or undefined where
 * no roof over the wall goes below the flat top. A roof that only ends against the wall there does
 * not count, even where it passes over another part of the wall. A roof that starts at the outer
 * face of the wall cuts nothing from it, and the floor of a box gutter can lie wholly outside it, so
 * the roofing over the stone itself counts beside the cut.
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
    const overStone = wallTopOver(openingStoneOutline(node, stone), wallHeight(wall), overWall)
    return Math.min(
      lowestCutOver(node, stone, { wall, topCut }),
      ...overStone.flat().map(({ height }) => height),
    )
  }
}
