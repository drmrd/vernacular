import { describe, expect, it } from 'vitest'
import { edgeKindsForForm } from '../index'
import {
  kindsById,
  kindsRecord,
  rotated,
  taperedBlock,
  turnedSquare,
  withKinds,
} from './roof-form-test-support'
import { sampleRoof } from './roof-samples-test-support'

describe('edgeKindsForForm for the shed form', () => {
  it('weights each abutting edge by its length when it picks the shed eave', () => {
    const block = withKinds(taperedBlock(), { south: 'abutting', east: 'abutting' })

    expect(edgeKindsForForm(block, 'shed')).toEqual(
      kindsRecord('abutting', 'abutting', 'eave', 'gable'),
    )
  })

  describe('for an outline turned so that its ties carry rounding noise', () => {
    const TURN_RADIANS = 0.1

    it('puts the shed eave on the east edge of a turned outline between two abutting edges', () => {
      const outline = rotated(
        sampleRoof({ south: 'abutting', north: 'abutting' }).outline,
        TURN_RADIANS,
      )

      expect(edgeKindsForForm(outline, 'shed')).toEqual(
        kindsRecord('abutting', 'eave', 'abutting', 'gable'),
      )
    })

    it('puts the shed eave on the first edge of a turned square with no abutting edge', () => {
      expect(edgeKindsForForm(turnedSquare(TURN_RADIANS), 'shed')).toEqual(
        kindsById(
          ['edge-0', 'eave'],
          ['edge-1', 'gable'],
          ['edge-2', 'gable'],
          ['edge-3', 'gable'],
        ),
      )
    })
  })
})
