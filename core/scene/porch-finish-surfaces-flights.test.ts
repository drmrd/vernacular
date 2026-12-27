import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import {
  porchWithFlightsOnTwoSides,
  porchWithTwoFlightsOnOneSide,
  samplePorch,
} from '../porch/porch-samples-test-support'
import { keysOf, nodeOf } from './porch-finish-surfaces-test-support'

const GRADE_AT_DECK_MM = -450
const STEPS = 'porch-part:porch-sample:steps'

function flight(stepsId: string): string {
  return `${STEPS}:${stepsId}`
}

const porch = samplePorch()
const broken: Porch = { ...porch, railing: { ...porch.railing, height: 0 } }

describe('the flights among the surfaces of a porch', () => {
  it.each([
    ['one flight', porch, ['front-steps']],
    ['flights on two sides', porchWithFlightsOnTwoSides(), ['front-steps', 'side-steps']],
    ['two flights on one side', porchWithTwoFlightsOnOneSide(), ['far-steps', 'near-steps']],
  ])('follow the steps as a whole, in the stored order, with %s', (_with, stepped, ids) => {
    expect(keysOf(stepped).stepsParts).toStrictEqual([STEPS, ...ids.map(flight)])
  })

  it.each([
    ['with no flight', samplePorch({ steps: [] }), undefined],
    ['whose flight has no tread because the grade is at the deck', porch, GRADE_AT_DECK_MM],
    ['that breaks a rule and so draws nothing', broken, undefined],
  ])('are not listed, nor are the steps, for a porch %s', (_with, stepless, grade) => {
    expect(keysOf(stepless, nodeOf(stepless, grade)).stepsParts).toStrictEqual([])
  })

  it('are none of the parts, which hold the steps once', () => {
    const { parts, stepsParts } = keysOf(porchWithFlightsOnTwoSides())

    expect(parts.filter((key) => key.startsWith(STEPS))).toStrictEqual([STEPS])
    expect(stepsParts).toHaveLength(3)
  })
})
