import { describe, expect, it } from 'vitest'
import { createPorch } from '../porch/create-porch'
import { porchRoof } from '../porch/porch-roof'
import { runOnAbuttingEdge } from './abutting-edge-run-on'
import {
  joinedSamplePorch,
  mainRoof,
  roofOfCorners,
  SAMPLE_CEILING_HEIGHT_MM,
  sampleFloor,
} from './joined-roof-samples-test-support'
import { roofBody, type RoofBody } from './roof-body'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'

const FLOOR = sampleFloor('ground', 0)
const FAR_HOUSE_LEFT_MM = 30000
const FAR_HOUSE_RIGHT_MM = 40000
const FAR_HOUSE_DEPTH_MM = 4000

function bodyOf(roof: Roof | undefined): RoofBody {
  if (roof === undefined) throw new Error('expected a roof')
  return roofBody(roof, FLOOR)
}

function porchBody(overrides: Partial<Porch> = {}): RoofBody {
  return bodyOf(
    porchRoof(joinedSamplePorch({ plateHeight: SAMPLE_CEILING_HEIGHT_MM, ...overrides })),
  )
}

function startsOf(roof: Roof): Point[] {
  return roof.outline.map((edge) => edge.start)
}

function farRoof(): Roof {
  const corners: Point[] = [
    { x: FAR_HOUSE_LEFT_MM, y: 0 },
    { x: FAR_HOUSE_RIGHT_MM, y: 0 },
    { x: FAR_HOUSE_RIGHT_MM, y: FAR_HOUSE_DEPTH_MM },
    { x: FAR_HOUSE_LEFT_MM, y: FAR_HOUSE_DEPTH_MM },
  ]
  return roofOfCorners(
    'roof-far',
    corners.map((point) => ({ point, kind: 'eave' as const })),
  )
}

function porchRunTo(northY: number): Point[] {
  return [
    { x: 2000, y: -2000 },
    { x: 8000, y: -2000 },
    { x: 8000, y: northY },
    { x: 2000, y: northY },
  ]
}

describe('runOnAbuttingEdge', () => {
  const house = bodyOf(mainRoof())

  it('moves the abutting north edge of a porch at the wall height to y = 1500', () => {
    const body = porchBody()

    const roof = runOnAbuttingEdge(body, [house])

    expect(startsOf(roof)).toEqual(porchRunTo(1500))
    expect(roof.outline.map((edge) => [edge.id, edge.kind])).toEqual(
      body.roof.outline.map((edge) => [edge.id, edge.kind]),
    )
  })

  it('returns the same roof for a porch under the main eave', () => {
    const body = porchBody({ plateHeight: 2150 })

    expect(runOnAbuttingEdge(body, [house])).toBe(body.roof)
  })

  it('returns the same roof for a porch whose ridge stands above the house ridge', () => {
    const body = porchBody({ roof: { pitch: 0.6, overhang: 300 } })

    expect(runOnAbuttingEdge(body, [house])).toBe(body.roof)
  })

  it('moves the abutting north edge of a porch as steep as the house to the house ridge at y = 3000', () => {
    const body = porchBody({ roof: { pitch: 0.5, overhang: 300 } })

    expect(startsOf(runOnAbuttingEdge(body, [house]))).toEqual(porchRunTo(3000))
  })

  it('returns the same roof for a porch that reaches past the corner of the house', () => {
    const porch = createPorch({
      id: 'porch-corner',
      edges: [
        { id: 'south', start: { x: -1000, y: -2000 } },
        { id: 'east', start: { x: 3000, y: -2000 } },
        { id: 'north', start: { x: 3000, y: 0 }, kind: 'attached' },
        { id: 'west', start: { x: -1000, y: 0 } },
      ],
      deckDrop: 450,
      plateHeight: SAMPLE_CEILING_HEIGHT_MM,
      roof: { pitch: 0.25, overhang: 300 },
    })
    const body = bodyOf(porchRoof(porch))

    expect(runOnAbuttingEdge(body, [house])).toBe(body.roof)
  })

  it('returns the same roof for a porch with two abutting edges', () => {
    const sample = joinedSamplePorch({ plateHeight: SAMPLE_CEILING_HEIGHT_MM })
    const porch = {
      ...sample,
      outline: sample.outline.map((edge) =>
        edge.id === 'east' ? { ...edge, roofEdge: 'abutting' as const } : edge,
      ),
    }
    const body = bodyOf(porchRoof(porch))

    expect(runOnAbuttingEdge(body, [house])).toBe(body.roof)
  })

  it('returns the same roof with no roof on the floor', () => {
    const body = porchBody()

    expect(runOnAbuttingEdge(body, [])).toBe(body.roof)
  })

  it('runs on into the roof that it stands above when the floor has two', () => {
    const body = porchBody()

    expect(startsOf(runOnAbuttingEdge(body, [bodyOf(farRoof()), house]))).toEqual(porchRunTo(1500))
  })
})
