import { describe, expect, it } from 'vitest'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { deletedSentence } from './deleted-sentence'

const LABELS = new Map([
  ['wall:w1', 'Wall 1'],
  ['wall:w2', 'Wall 2'],
  ['furniture:sofa', 'Sofa'],
])

describe('the sentence of a delete', () => {
  it.each([
    ['names the one element by its label', ['wall:w2'], 'Deleted Wall 2'],
    ['counts several elements', ['wall:w1', 'wall:w2', 'furniture:sofa'], 'Deleted 3 elements'],
    ['counts one element that has no label', ['wall:w9'], 'Deleted 1 element'],
  ])('%s', (_, keys, sentence) => {
    expect(deletedSentence(keys.map(elementRefOf), LABELS)).toBe(sentence)
  })
})
