import { describe, expect, it } from 'vitest'
import { edgeKindsForForm } from '../index'
import {
  eachStart,
  kindsById,
  kindsRecord,
  taperedBlock,
  trapezoid,
  turnedSquare,
} from './roof-form-test-support'
import { sampleRoof } from './roof-samples-test-support'

describe('edgeKindsForForm', () => {
  describe('with an abutting edge', () => {
    const porch = sampleRoof({ north: 'abutting' }).outline
    const leanTo = sampleRoof({ east: 'gable', north: 'abutting', west: 'gable' }).outline
    const corner = sampleRoof({ north: 'abutting', west: 'abutting' }).outline
    const betweenWalls = sampleRoof({ south: 'abutting', north: 'abutting' }).outline

    it('keeps the abutting edge of a porch roof for the hip form', () => {
      expect(edgeKindsForForm(porch, 'hip')).toEqual(
        kindsRecord('eave', 'eave', 'abutting', 'eave'),
      )
    })

    it('keeps the abutting edge of a porch roof for the gable form', () => {
      expect(edgeKindsForForm(porch, 'gable')).toEqual(
        kindsRecord('gable', 'eave', 'abutting', 'eave'),
      )
    })

    it('keeps the abutting edge of a porch roof for the shed form', () => {
      expect(edgeKindsForForm(porch, 'shed')).toEqual(
        kindsRecord('eave', 'gable', 'abutting', 'gable'),
      )
    })

    it('sets the hip form from a lean-to without changing its abutting edge', () => {
      expect(edgeKindsForForm(leanTo, 'hip')).toEqual(
        kindsRecord('eave', 'eave', 'abutting', 'eave'),
      )
    })

    it('puts the shed eave on the edge that faces away from the abutting edge', () => {
      const westAbutting = sampleRoof({ west: 'abutting' }).outline

      expect(edgeKindsForForm(westAbutting, 'shed')).toEqual(
        kindsRecord('gable', 'eave', 'gable', 'abutting'),
      )
    })

    it('puts the shed eave on the same edge wherever the outline starts', () => {
      for (const outline of eachStart(porch)) {
        expect(edgeKindsForForm(outline, 'shed')).toEqual(
          kindsRecord('eave', 'gable', 'abutting', 'gable'),
        )
        expect(edgeKindsForForm(outline, 'gable')).toEqual(
          kindsRecord('gable', 'eave', 'abutting', 'eave'),
        )
      }
    })

    it('faces the shed eave away from the longer of two abutting edges', () => {
      expect(edgeKindsForForm(corner, 'shed')).toEqual(
        kindsRecord('eave', 'gable', 'abutting', 'abutting'),
      )
    })

    it('refuses the gable form when no two opposite edges are free', () => {
      expect(() => edgeKindsForForm(corner, 'gable')).toThrow(/opposite edges/)
    })

    it('puts the gable eaves on the free pair between two abutting edges', () => {
      expect(edgeKindsForForm(betweenWalls, 'gable')).toEqual(
        kindsRecord('abutting', 'eave', 'abutting', 'eave'),
      )
      expect(edgeKindsForForm(betweenWalls, 'shed')).toEqual(
        kindsRecord('abutting', 'eave', 'abutting', 'gable'),
      )
    })
  })

  describe('for an outline that is not a rectangle', () => {
    it('puts the gable eaves on the bases of a trapezoid wherever the outline starts', () => {
      for (const outline of eachStart(trapezoid())) {
        expect(edgeKindsForForm(outline, 'gable')).toEqual(
          kindsById(
            ['long-base', 'eave'],
            ['right-leg', 'gable'],
            ['short-base', 'eave'],
            ['left-leg', 'gable'],
          ),
        )
      }
    })

    it('puts the gable eaves on the long sides of a tapered outline wherever it starts', () => {
      for (const outline of eachStart(taperedBlock())) {
        expect(edgeKindsForForm(outline, 'gable')).toEqual(
          kindsRecord('eave', 'gable', 'eave', 'gable'),
        )
      }
    })

    it('puts the gable eaves on the first and third edges of a turned square wherever it starts', () => {
      for (const outline of eachStart(turnedSquare())) {
        const [first, second, third, fourth] = outline.map(({ id }) => id)

        expect(edgeKindsForForm(outline, 'gable')).toEqual(
          kindsById(
            [first ?? '', 'eave'],
            [second ?? '', 'gable'],
            [third ?? '', 'eave'],
            [fourth ?? '', 'gable'],
          ),
        )
      }
    })
  })
})
