import { describe, expect, it } from 'vitest'
import type { PatternMotif } from './pattern-motif'
import { rasterPattern } from './pattern-raster'

const MOTIF: PatternMotif = {
  kind: 'courses',
  unitWidth: 256,
  courseHeight: 128,
  stagger: 0.5,
  jointWidth: 8,
}

describe('rasterPattern', () => {
  it('refuses a pattern raster with no colors', () => {
    expect(() => rasterPattern(MOTIF, [])).toThrow(/at least one color/)
  })
})
