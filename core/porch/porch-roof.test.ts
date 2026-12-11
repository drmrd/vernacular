import { describe, expect, it } from 'vitest'
import type { Porch, PorchEdge } from '../model/porch'
import type { RoofEdgeKind } from '../model/roof'
import { checkedRoof } from '../roof/roof-rules'
import { porchRoof } from './porch-roof'
import { samplePorch } from './porch-samples-test-support'

function edgeKindsOf(porch: Porch): Record<string, RoofEdgeKind> {
  const roof = porchRoof(porch)
  return Object.fromEntries((roof?.outline ?? []).map((edge) => [edge.id, edge.kind]))
}

function withRoofEdge(porch: Porch, edgeIds: string[], roofEdge: RoofEdgeKind): Porch {
  const outline: PorchEdge[] = porch.outline.map((edge) =>
    edgeIds.includes(edge.id) ? { ...edge, roofEdge } : edge,
  )
  return { ...porch, outline }
}

describe('porchRoof', () => {
  it('gives the roof the id of its porch', () => {
    expect(porchRoof(samplePorch())?.id).toBe('porch-sample')
  })

  it('makes the open edges eaves and the attached edge abutting', () => {
    expect(edgeKindsOf(samplePorch())).toEqual({
      south: 'eave',
      east: 'eave',
      north: 'abutting',
      west: 'eave',
    })
  })

  it('keeps the start of every porch edge on the matching roof edge', () => {
    const porch = samplePorch()
    const roof = porchRoof(porch)

    expect(roof?.outline.map(({ id, start }) => ({ id, start }))).toEqual(
      porch.outline.map(({ id, start }) => ({ id, start })),
    )
  })

  it('carries the pitch and overhang of the porch roof and the plate height of the porch', () => {
    expect(porchRoof(samplePorch())).toMatchObject({
      pitch: 0.25,
      overhang: 300,
      plateHeight: 2700,
    })
  })

  it('gives the rake the same overhang as the eaves', () => {
    expect(porchRoof(samplePorch())?.rakeOverhang).toBe(300)
  })

  it('makes an edge a gable when the porch edge asks for one', () => {
    const porch = withRoofEdge(samplePorch(), ['east', 'west'], 'gable')

    expect(edgeKindsOf(porch)).toEqual({
      south: 'eave',
      east: 'gable',
      north: 'abutting',
      west: 'gable',
    })
  })

  it('leaves the plate height out when the porch has none', () => {
    const porch = samplePorch()
    delete porch.plateHeight

    expect(porchRoof(porch)).not.toHaveProperty('plateHeight')
  })

  it('gives no roof for a porch with a plate height and no roof', () => {
    const porch = samplePorch()
    delete porch.roof

    expect(porch.plateHeight).toBe(2700)
    expect(porchRoof(porch)).toBeUndefined()
  })

  it('gives no roof for a porch with no roof', () => {
    const porchWithoutRoof = samplePorch()
    delete porchWithoutRoof.roof

    expect(porchRoof(porchWithoutRoof)).toBeUndefined()
  })

  it('gives a roof that the roof rules accept unchanged', () => {
    const roof = porchRoof(samplePorch())

    expect(roof).toBeDefined()
    expect(checkedRoof(roof!)).toEqual(roof)
  })
})
