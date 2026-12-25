import { describe, expect, it } from 'vitest'
import { surfaceKey, type PorchPart, type SurfaceRef } from '../model/paint'
import { porchPartSurface } from '../scene/porch-node-id'
import { isPorchPaintKey } from './porch-paint-keys'

const PORCH_PARTS: readonly PorchPart[] = ['columns', 'piers', 'steps', 'railing', 'trim', 'base']

const porchSurfaces = (porchId: string): SurfaceRef[] => [
  { kind: 'porch-floor', porchId },
  { kind: 'porch-ceiling', porchId },
  { kind: 'porch-roof', porchId },
  { kind: 'porch-roof', porchId, edgeId: 'south' },
  { kind: 'porch-roof', porchId, edgeId: 'south', tier: 1 },
  { kind: 'porch-roof-deck', porchId },
  { kind: 'porch-gutter', porchId },
  ...PORCH_PARTS.map((part): SurfaceRef => ({ kind: 'porch-part', porchId, part })),
]

describe('isPorchPaintKey', () => {
  it('recognizes the base of a porch deck, keyed as a part of its porch', () => {
    const key = surfaceKey(porchPartSurface('p1', 'base'))

    expect(key).toBe('porch-part:p1:base')
    expect(isPorchPaintKey(key, 'p1')).toBe(true)
  })

  it.each(porchSurfaces('p1').map((ref) => [surfaceKey(ref)]))(
    'recognizes %s as a paint key of porch p1',
    (key) => {
      expect(isPorchPaintKey(key, 'p1')).toBe(true)
    },
  )

  it.each([
    ...porchSurfaces('p10').map(surfaceKey),
    'porch-roof:p2:p1',
    'roof-plane:p1',
    'chimney:p1',
  ])('does not recognize %s as a paint key of porch p1', (key) => {
    expect(isPorchPaintKey(key, 'p1')).toBe(false)
  })
})
