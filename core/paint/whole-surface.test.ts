import { describe, expect, it } from 'vitest'
import { surfaceKey, type SurfaceRef } from '../model/paint'
import { porchFlightSurface, porchPartSurface } from '../scene/porch-node-id'
import { wholeSurfaceOf } from './whole-surface'

describe('wholeSurfaceOf', () => {
  it('drops the edge from a roof-plane ref, naming the whole roof', () => {
    const result = wholeSurfaceOf({ kind: 'roof-plane', roofId: 'r1', edgeId: 'e2' })

    expect(result).toEqual({ kind: 'roof-plane', roofId: 'r1' })
    expect('edgeId' in result).toBe(false)
    expect(surfaceKey(result)).toBe('roof-plane:r1')
  })

  it('drops the tier and the edge from an upper roof-plane ref, naming the whole roof', () => {
    const result = wholeSurfaceOf({ kind: 'roof-plane', roofId: 'r1', edgeId: 'e2', tier: 1 })

    expect(result).toEqual({ kind: 'roof-plane', roofId: 'r1' })
    expect('tier' in result).toBe(false)
    expect(surfaceKey(result)).toBe('roof-plane:r1')
  })

  it('returns an edge-less roof-plane ref equal to itself', () => {
    const result = wholeSurfaceOf({ kind: 'roof-plane', roofId: 'r1' })

    expect(result).toEqual({ kind: 'roof-plane', roofId: 'r1' })
    expect('edgeId' in result).toBe(false)
  })

  it('drops the flight from a porch-part ref, naming the steps of the porch', () => {
    const result = wholeSurfaceOf(porchFlightSurface('p', 's1'))

    expect(result).toStrictEqual(porchPartSurface('p', 'steps'))
    expect(surfaceKey(result)).toBe('porch-part:p:steps')
  })

  it.each<SurfaceRef>([
    { kind: 'wall-face', wallId: 'w1', side: 'left', region: 'dado' },
    { kind: 'floor', floorId: 'f1' },
    { kind: 'chimney', chimneyId: 'c1' },
    porchPartSurface('p', 'steps'),
    porchPartSurface('p', 'base'),
  ])('leaves a $kind ref unchanged', (ref) => {
    expect(wholeSurfaceOf(ref)).toEqual(ref)
  })
})
