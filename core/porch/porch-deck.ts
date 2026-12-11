import { polygonArea } from '../geometry/polygon'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import type { PorchLevels } from './porch-levels'

export interface PorchDeck {
  outline: Point[]
  top: number
  bottom: number
}

/** The wall below the deck on one open edge, from the deck bottom down to grade. */
export interface PorchApron {
  edgeId: string
  from: Point
  to: Point
  top: number
  bottom: number
}

export function porchDeck(porch: Porch, levels: PorchLevels): PorchDeck {
  return {
    outline: porch.outline.map((edge) => edge.start),
    top: levels.deckTop,
    bottom: levels.deckBottom,
  }
}

/** One apron for each open edge, and none where the deck bottom is at or below grade. */
export function porchAprons(porch: Porch, levels: PorchLevels): PorchApron[] {
  if (levels.deckBottom <= levels.grade) return []
  return porch.outline.flatMap((edge, index) => {
    if (edge.kind === 'attached') return []
    const next = porch.outline[(index + 1) % porch.outline.length] ?? edge
    return [
      {
        edgeId: edge.id,
        from: edge.start,
        to: next.start,
        top: levels.deckBottom,
        bottom: levels.grade,
      },
    ]
  })
}

/** The plan area of the porch in square millimeters. */
export function porchArea(porch: Porch): number {
  return Math.abs(polygonArea(porch.outline.map((edge) => edge.start)))
}
