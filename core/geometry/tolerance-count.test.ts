import { describe, expect, it } from 'vitest'
import { countToCover, LENGTH_TOLERANCE_MM } from './tolerance'

const STEP_MM = 140
const STEP_COUNT = 10
const EXACT_LENGTH_MM = STEP_MM * STEP_COUNT

describe('the tolerant step count', () => {
  it('counts an exact multiple of the step as length divided by step', () => {
    expect(countToCover(EXACT_LENGTH_MM, STEP_MM)).toBe(STEP_COUNT)
  })

  it('ignores float noise under the length tolerance on an exact multiple', () => {
    const noise = LENGTH_TOLERANCE_MM / 2

    expect(countToCover(EXACT_LENGTH_MM + noise, STEP_MM)).toBe(STEP_COUNT)
    expect(countToCover(EXACT_LENGTH_MM - noise, STEP_MM)).toBe(STEP_COUNT)
  })

  it('needs one more step when the length is clearly over the tolerance past a multiple', () => {
    expect(countToCover(EXACT_LENGTH_MM + LENGTH_TOLERANCE_MM * 2, STEP_MM)).toBe(STEP_COUNT + 1)
  })

  it('counts a length just under one step as one step', () => {
    expect(countToCover(STEP_MM - LENGTH_TOLERANCE_MM * 2, STEP_MM)).toBe(1)
  })
})
