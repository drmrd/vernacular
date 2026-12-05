import { describe, expect, it } from 'vitest'

import { qualityLevelFor, qualitySettingsFor } from '../index'

import type { QualityLevel } from '../index'

const BACKENDS = ['webgpu', 'webgl2'] as const
const LEVELS: readonly QualityLevel[] = ['full', 'plain']

describe('qualityLevelFor', () => {
  it.each(BACKENDS)('returns the pinned level on %s', (backend) => {
    for (const pinned of LEVELS) {
      expect(qualityLevelFor({ backend, pinned, frameTimeMs: undefined })).toBe(pinned)
    }
  })

  it('starts WebGPU at the full level when nothing is pinned', () => {
    expect(qualityLevelFor({ backend: 'webgpu', pinned: undefined, frameTimeMs: undefined })).toBe(
      'full',
    )
  })

  it('starts WebGL 2 at the plain level when nothing is pinned', () => {
    expect(qualityLevelFor({ backend: 'webgl2', pinned: undefined, frameTimeMs: undefined })).toBe(
      'plain',
    )
  })

  it('ignores the measured frame time', () => {
    const slowFrameMs = 500
    expect(
      qualityLevelFor({ backend: 'webgpu', pinned: undefined, frameTimeMs: slowFrameMs }),
    ).toBe('full')
  })
})

describe('qualitySettingsFor', () => {
  it('gathers occlusion with a large shadow map and no pixel-ratio cap at the full level', () => {
    expect(qualitySettingsFor('full')).toEqual({
      occlusionGather: true,
      shadowMapSize: 2048,
      maxPixelRatio: undefined,
    })
  })

  it('skips the occlusion gather and caps the pixel ratio at the plain level', () => {
    expect(qualitySettingsFor('plain')).toEqual({
      occlusionGather: false,
      shadowMapSize: 1024,
      maxPixelRatio: 1,
    })
  })
})
