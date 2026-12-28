import { rectangleOutline } from '../geometry/turned-outlines'
import { dot, shift, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import { heightPlaneAt } from '../roof/roof-hidden-regions'
import type { WallCover } from '../roof/wall-cover'
import type { OpeningFillExtent } from './opening-fill'
import {
  openingStoneOutline,
  type OpeningStone,
  type OpeningStoneSite,
} from './opening-stone-boxes'
import type { OpeningSceneNode, WallSceneNode } from './scene-graph'
import { wallHeight } from './wall-height'
import { planeOf, wallTopOver } from './wall-top'

/** The ground behind a stone: as far into the wall from its face as the stone stands out from it. */
function groundBehind(
  node: OpeningSceneNode,
  along: OpeningFillExtent,
  [faceMm, frontMm]: readonly [number, number],
): Point[] {
  const middleOnCenterline = shift(node.center, node.along, (along.min + along.max) / 2)
  const middle = shift(middleOnCenterline, node.normal, faceMm - (frontMm - faceMm) / 2)
  return rectangleOutline(middle, node.along, {
    along: along.max - along.min,
    across: Math.abs(frontMm - faceMm),
  })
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
  const faceAndFront =
    across.min > 0 ? ([across.min, across.max] as const) : ([across.max, across.min] as const)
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
 * The lowest height over a stone of the roofs that pass over its wall, or undefined where none goes
 * below the flat top. A roof that starts at the outer face of the wall cuts nothing from it, and the
 * floor of a box gutter can lie wholly outside it, so the roofing over the stone itself counts beside
 * the cut.
 */
export function roofOverStones(
  node: OpeningSceneNode,
  wall: WallSceneNode,
): OpeningStoneSite['roofOver'] {
  const { topCut = [], roofBelowTop = [] } = wall
  if (topCut.length === 0 && roofBelowTop.length === 0) return undefined
  return (stone) => {
    const overStone = wallTopOver(openingStoneOutline(node, stone), wallHeight(wall), roofBelowTop)
    return Math.min(
      lowestCutOver(node, stone, { wall, topCut }),
      ...overStone.flat().map(({ height }) => height),
    )
  }
}
