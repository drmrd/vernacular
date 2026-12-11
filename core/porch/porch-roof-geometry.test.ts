import { describe, expect, it } from 'vitest'
import type { Porch, PorchEdge } from '../model/porch'
import { deriveRoofGeometry } from '../roof/roof-geometry'
import { porchRoof } from './porch-roof'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from './porch-samples-test-support'

const OVERHANG_MM = 300
const PORCH_LENGTH_MM = 6000
const PORCH_DEPTH_MM = 2400
const FLOOR = SAMPLE_PORCH_CONTEXT.floor

function roofGeometryOf(porch: Porch) {
  const roof = porchRoof(porch)
  if (!roof) throw new Error('The sample porch has a roof')
  return deriveRoofGeometry(roof, FLOOR)
}

function withGableEnds(porch: Porch, edgeIds: string[]): Porch {
  const outline: PorchEdge[] = porch.outline.map((edge) =>
    edgeIds.includes(edge.id) ? { ...edge, roofEdge: 'gable' } : edge,
  )
  return { ...porch, outline }
}

describe('the roof geometry of a porch', () => {
  it('reaches the overhang past the three open sides and stops at the wall', () => {
    expect(roofGeometryOf(samplePorch()).footprint).toEqual([
      { x: -OVERHANG_MM, y: -OVERHANG_MM },
      { x: PORCH_LENGTH_MM + OVERHANG_MM, y: -OVERHANG_MM },
      { x: PORCH_LENGTH_MM + OVERHANG_MM, y: PORCH_DEPTH_MM },
      { x: -OVERHANG_MM, y: PORCH_DEPTH_MM },
    ])
  })

  it('has three faces and no gable end wall when every open side is an eave', () => {
    const geometry = roofGeometryOf(samplePorch())

    expect(geometry.faces).toHaveLength(3)
    expect(geometry.gableEndWalls).toEqual([])
  })

  it('has a gable end wall on each side that asks for a gable', () => {
    const geometry = roofGeometryOf(withGableEnds(samplePorch(), ['east', 'west']))

    expect(geometry.gableEndWalls).toHaveLength(2)
  })
})
