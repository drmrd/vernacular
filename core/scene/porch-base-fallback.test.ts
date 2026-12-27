import { describe, expect, it } from 'vitest'
import { porchBaseFallback, type PorchSurfaceRef } from '../index'
import { createFloor } from '../model/factories'
import type { Porch } from '../model/porch'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../porch/porch-samples-test-support'
import { porchSceneNode } from './porch-scene-node'

const TRIM: PorchSurfaceRef = { kind: 'porch-part', porchId: 'porch-sample', part: 'trim' }

const floor = createFloor('Ground', { id: 'floor-1', ...SAMPLE_PORCH_CONTEXT.floor })

function fallbackOf(porch: Porch) {
  const { gradeElevation } = SAMPLE_PORCH_CONTEXT
  return porchBaseFallback(porchSceneNode(porch, { floor, gradeElevation }))
}

function porchWithNoDeckMaterial(): Porch {
  const porch = samplePorch()
  delete porch.deckMaterial
  return porch
}

describe('the finish that the base of a porch deck draws while it has none of its own', () => {
  it.each<[string, Porch]>([
    ['no material', porchWithNoDeckMaterial()],
    ['wood', samplePorch({ deckMaterial: 'wood' })],
    ['a material this build does not know', samplePorch({ deckMaterial: 'unknown-material' })],
  ])('is that of the trim for a deck with %s', (_material, porch) => {
    expect(fallbackOf(porch)).toStrictEqual(TRIM)
  })

  it.each(['masonry', 'stone'])('is that of no surface for a %s deck', (deckMaterial) => {
    expect(fallbackOf(samplePorch({ deckMaterial }))).toBeUndefined()
  })

  it('is that of no surface for a porch that breaks a rule and so draws no deck', () => {
    const porch = samplePorch()

    const broken = { ...porch, railing: { ...porch.railing, height: 0 } }

    expect(fallbackOf(broken)).toBeUndefined()
  })
})
