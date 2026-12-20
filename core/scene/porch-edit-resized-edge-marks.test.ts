import { describe, expect, it } from 'vitest'
import { createWall } from '../model/factories'
import type { Porch, PorchEdge, PorchEdgeKind } from '../model/porch'
import type { Wall } from '../model/types'
import { porchWithFlightsOnTwoSides, samplePorch } from '../porch/porch-samples-test-support'
import { withResizedEdgesMarked } from './porch-edit'

const WALL_THICKNESS_MM = 230
const HALF_WALL_THICKNESS_MM = WALL_THICKNESS_MM / 2
const PORCH_LENGTH_MM = 6000
const FAR_EDGE_OUT_MM = 1000

/** A wall that has its west face on the line of the east side of the sample porch, south of it. */
function wallBesideTheFarEnd(): Wall {
  const x = PORCH_LENGTH_MM + HALF_WALL_THICKNESS_MM
  return createWall(
    { x, y: -3000 },
    { x, y: -500 },
    { id: 'east-wall', thickness: WALL_THICKNESS_MM },
  )
}

/** The porch with its south side moved `FAR_EDGE_OUT_MM` south, which lengthens its east and west sides. */
function withFarEdgeOut(porch: Porch): PorchEdge[] {
  return porch.outline.map((edge) =>
    edge.id === 'south' || edge.id === 'east'
      ? { ...edge, start: { x: edge.start.x, y: edge.start.y - FAR_EDGE_OUT_MM } }
      : edge,
  )
}

function kindsById(edges: readonly PorchEdge[]): Record<string, PorchEdgeKind> {
  return Object.fromEntries(edges.map((edge) => [edge.id, edge.kind]))
}

describe('the edge kinds of a porch whose side is lengthened onto a wall face', () => {
  it('marks an open side with no flight attached', () => {
    const porch = samplePorch()

    const marked = withResizedEdgesMarked(porch, withFarEdgeOut(porch), [wallBesideTheFarEnd()])

    expect(kindsById(marked)).toEqual({
      south: 'open',
      east: 'attached',
      north: 'open',
      west: 'open',
    })
  })

  it('keeps an open side that holds a flight open, as it stays on its line', () => {
    const porch = porchWithFlightsOnTwoSides()

    const marked = withResizedEdgesMarked(porch, withFarEdgeOut(porch), [wallBesideTheFarEnd()])

    expect(marked.find((edge) => edge.id === 'east')?.kind).toBe('open')
  })
})
