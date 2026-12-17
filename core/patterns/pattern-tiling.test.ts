import { describe, expect, it } from 'vitest'

import type { PatternMotif } from './pattern-motif'
import { patternTiling } from './pattern-tiling'

const courses: PatternMotif = {
  kind: 'courses',
  unitWidth: 300,
  courseHeight: 100,
  stagger: 0.5,
  jointWidth: 4,
}
const seams: PatternMotif = { kind: 'seams', seamSpacing: 400, seamWidth: 10 }
const blocks: PatternMotif = { kind: 'blocks', blockSize: 120, slatsPerBlock: 3, lineWidth: 2 }

describe('patternTiling', () => {
  it('gives the unit width by two courses for a courses motif, times the scale', () => {
    expect(patternTiling(courses, 1.5)).toEqual({ width: 450, height: 300 })
  })

  it('gives a square of the seam spacing for a seams motif, times the scale', () => {
    expect(patternTiling(seams, 0.5)).toEqual({ width: 200, height: 200 })
  })

  it('gives a square of two block sizes for a blocks motif, times the scale', () => {
    expect(patternTiling(blocks, 1.5)).toEqual({ width: 360, height: 360 })
  })

  it('returns the cell size unchanged at scale 1', () => {
    expect(patternTiling(courses, 1)).toEqual({ width: 300, height: 200 })
  })
})
