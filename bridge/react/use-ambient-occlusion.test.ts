import { describe, expect, it } from 'vitest'

import { qualitySettingsFor } from '../../core'
import { ambientOcclusionActiveFor } from './use-ambient-occlusion'

describe('ambientOcclusionActiveFor', () => {
  const full = qualitySettingsFor('full')

  it('runs the occlusion pass when realistic lighting is requested, with no site involved', () => {
    expect(ambientOcclusionActiveFor(true, full)).toBe(true)
  })

  it('skips the occlusion pass when realistic lighting is not requested', () => {
    expect(ambientOcclusionActiveFor(false, full)).toBe(false)
  })

  it('skips the occlusion pass at the plain level even in daylight', () => {
    expect(ambientOcclusionActiveFor(true, qualitySettingsFor('plain'))).toBe(false)
  })
})
