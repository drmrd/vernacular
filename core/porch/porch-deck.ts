import { cornersOf, nextOf } from '../geometry/convex-loop-rules'
import { convexParts } from '../geometry/convex-parts'
import { subtractConvexPolygons } from '../geometry/convex-subtract'
import { polygonArea } from '../geometry/polygon'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { porchMaterialFor, type PorchMaterialId } from '../registries/porch-materials'
import {
  PORCH_APRON_SETBACK_MM,
  PORCH_DECK_SETBACK_MM,
  PORCH_DECK_WALL_LAP_MM,
} from './porch-dimensions'
import type { PorchLevels } from './porch-levels'
import { setBackCorners } from './porch-set-back-outline'
import { columnsStandOnPiers } from './porch-supports'

export interface PorchDeck {
  /** The outline of the porch, which the plan draws and a click hits. */
  outline: Point[]
  /**
   * The edge of the solid deck: the outline, or, with piers that rise through the deck, a line just
   * behind them on the open edges and just past the wall line on the attached ones.
   */
  edge: Point[]
  /** Convex, counterclockwise parts that tile the solid deck once, less the bays that reach it. */
  parts: Point[][]
  top: number
  bottom: number
  /** The material the deck resolves to. Always one this build knows. */
  material: PorchMaterialId
}

/** The wall below the deck on one open edge, behind the pier faces, from the deck bottom to the base. */
export interface PorchApron {
  edgeId: string
  from: Point
  to: Point
  top: number
  bottom: number
}

/** Raised piers over another story are pedestals on the deck, so nothing rises through it. */
function piersRiseThroughDeck(porch: Porch, levels: PorchLevels): boolean {
  return levels.base === levels.grade && columnsStandOnPiers(porch, levels)
}

/** The corners of `PorchDeck.edge`, one for each corner of the outline and in the same order. */
export function solidDeckEdge(porch: Porch, levels: PorchLevels): Point[] {
  return piersRiseThroughDeck(porch, levels)
    ? setBackCorners(porch, {
        setback: PORCH_DECK_SETBACK_MM,
        wallLap: PORCH_DECK_WALL_LAP_MM,
      })
    : cornersOf(porch.outline)
}

/** The deck of a porch, less the ground of the given bays. */
export function porchDeck(
  porch: Porch,
  levels: PorchLevels,
  bayGrounds: readonly (readonly Point[])[] = [],
): PorchDeck {
  const edge = solidDeckEdge(porch, levels)
  return {
    outline: cornersOf(porch.outline),
    edge,
    parts: convexParts(edge).flatMap((part) => subtractConvexPolygons(part, bayGrounds)),
    top: levels.deckTop,
    bottom: levels.deckBottom,
    material: porchMaterialFor(porch.deckMaterial).id,
  }
}

/** One apron for each open edge, and none where the deck bottom is at or below the base. */
export function porchAprons(porch: Porch, levels: PorchLevels): PorchApron[] {
  if (levels.deckBottom <= levels.base) return []
  const corners = setBackCorners(porch, { setback: PORCH_APRON_SETBACK_MM, wallLap: 0 })
  return corners.flatMap((from, index) => {
    const edge = porch.outline[index]
    if (edge?.kind !== 'open') return []
    return [
      {
        edgeId: edge.id,
        from,
        to: nextOf(corners, index, from),
        top: levels.deckBottom,
        bottom: levels.base,
      },
    ]
  })
}

/** The plan area of the porch in square millimeters. */
export function porchArea(porch: Porch): number {
  return Math.abs(polygonArea(cornersOf(porch.outline)))
}
