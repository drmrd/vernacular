import { describe, expect, it } from 'vitest'
import type { Roof } from '../../../core'
import { hip, withSides } from '../../../core/roof/ends-joining-another-roof-test-support'
import { roofChangeSentences } from './roof-change-sentences'

const QUARTER_TURN_RADIANS = Math.PI / 2
const LABELS = new Map([
  ['main', 'Roof 1'],
  ['wing', 'Roof 2'],
])

const main = (): Roof => hip('main', [0, 0, 12000, 6000])
const wing = (): Roof => withSides(hip('wing', [4000, -3000, 8000, 5400]), { south: 'gable' })

function sentencesFor(change: { before: Roof[]; after: Roof[]; northBearing?: number }): string[] {
  return roofChangeSentences({
    northBearing: undefined,
    ...change,
    pressedRoofId: 'main',
    labelOf: (roofId) => LABELS.get(roofId) ?? roofId,
  })
}

describe('the sentences about the roofs beside a pressed one', () => {
  it('name both ends of a roof in one sentence', () => {
    const turnedAround = withSides(wing(), { south: 'eave', north: 'gable' })

    expect(sentencesFor({ before: [main(), wing()], after: [main(), turnedAround] })).toEqual([
      'Also changed: the south end of Roof 2 is now an eave; the north end of Roof 2 is now a gable.',
    ])
  })

  it('name an end by the compass of the site', () => {
    const gabled = withSides(wing(), { north: 'gable' })

    expect(
      sentencesFor({
        before: [main(), wing()],
        after: [main(), gabled],
        northBearing: QUARTER_TURN_RADIANS,
      }),
    ).toEqual(['Also changed: the east end of Roof 2 is now a gable.'])
  })

  it('leave out the pressed roof and a roof that was not there before', () => {
    const gabledMain = withSides(main(), { east: 'gable', west: 'gable' })

    expect(sentencesFor({ before: [main()], after: [gabledMain, wing()] })).toEqual([])
  })
})
