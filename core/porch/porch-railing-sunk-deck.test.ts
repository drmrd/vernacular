import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import { porchLevels, type PorchContext } from './porch-levels'
import { porchRailing } from './porch-railing'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from './porch-samples-test-support'

const SUNK_DECK_DROP_MM = 600
const SUNK_PIER_HEIGHT_MM = 400
const COLUMN_WIDTH_MM = 150
const WIDE_PIER_WIDTH_MM = 600
const MAXIMUM_SPACING_MM = 2400

const AT_GRADE: PorchContext = { ...SAMPLE_PORCH_CONTEXT, gradeElevation: 0 }

function sunkPorch(pierHeight: number): Porch {
  return samplePorch({
    deckDrop: SUNK_DECK_DROP_MM,
    supports: {
      shape: 'square',
      columnWidth: COLUMN_WIDTH_MM,
      maximumSpacing: MAXIMUM_SPACING_MM,
      pierHeight,
      pierWidth: WIDE_PIER_WIDTH_MM,
    },
  })
}

function runsAtGrade(porch: Porch) {
  return porchRailing(porch, porchLevels(porch, AT_GRADE))
}

describe('porchRailing on a deck sunk below grade', () => {
  it('ends the runs at the columns when the raised piers are left out', () => {
    const withoutRaisedPiers = runsAtGrade(sunkPorch(0))

    expect(withoutRaisedPiers.length).toBeGreaterThan(0)
    expect(runsAtGrade(sunkPorch(SUNK_PIER_HEIGHT_MM))).toEqual(withoutRaisedPiers)
  })
})
