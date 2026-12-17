import { describe, expect, it } from 'vitest'

import * as coreBarrel from '../index'
import type { PatternMotif } from './pattern-motif'
import { motifUnitSize, patternTiling } from './pattern-tiling'

const courses: PatternMotif = {
  kind: 'courses',
  unitWidth: 300,
  courseHeight: 100,
  stagger: 0.5,
  jointWidth: 4,
}
const seams: PatternMotif = { kind: 'seams', seamSpacing: 400, seamWidth: 10 }
const blocks: PatternMotif = { kind: 'blocks', blockSize: 120, slatsPerBlock: 3, lineWidth: 2 }

describe('motifUnitSize', () => {
  it('is the course height for a courses motif, not its unit width', () => {
    expect(motifUnitSize(courses)).toBe(100)
  })

  it('is the seam spacing for a seams motif', () => {
    expect(motifUnitSize(seams)).toBe(400)
  })

  it('is the block size for a blocks motif', () => {
    expect(motifUnitSize(blocks)).toBe(120)
  })

  it('is exported from the core barrel along with patternTiling', () => {
    expect(coreBarrel.motifUnitSize(courses)).toBe(100)
    expect(coreBarrel.patternTiling(courses, 100)).toEqual({ width: 300, height: 200 })
  })
})

describe('patternTiling', () => {
  it('scales a courses cell by the unit size over the course height', () => {
    expect(patternTiling(courses, 150)).toEqual({ width: 450, height: 300 })
  })

  it('scales a seams cell by the unit size over the seam spacing', () => {
    expect(patternTiling(seams, 200)).toEqual({ width: 200, height: 200 })
  })

  it('scales a blocks cell by the unit size over the block size', () => {
    expect(patternTiling(blocks, 180)).toEqual({ width: 360, height: 360 })
  })

  it('returns the cell unchanged when the unit size equals the motif unit size', () => {
    expect(patternTiling(courses, motifUnitSize(courses))).toEqual({ width: 300, height: 200 })
  })

  it.each([0, -50, Number.NaN, Number.POSITIVE_INFINITY])(
    'returns the cell unchanged for the unusable unit size %s',
    (unitSize) => {
      expect(patternTiling(courses, unitSize)).toEqual({ width: 300, height: 200 })
    },
  )
})
