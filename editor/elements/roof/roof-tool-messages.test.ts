import { describe, expect, it } from 'vitest'
import type { FloorStoryCoverRefusal } from '../../../core'
import { coverRefusalSentence } from './roof-tool-messages'

const SENTENCES: readonly (readonly [FloorStoryCoverRefusal, string])[] = [
  ['no-rooms', 'This story has no rooms to cover'],
  ['has-roofs', 'This story already has a roof'],
  ['slanted-side', 'This story has a slanted side. Draw its roof by corners'],
  ['separate-outlines', 'The rooms of this story do not form one outline'],
  ['short-side', 'A side of this story is too short to roof'],
  ['roof-rule', 'No roof fits this story'],
]

describe('coverRefusalSentence', () => {
  it.each(SENTENCES)('says the exact sentence for the %s refusal', (reason, sentence) => {
    expect(coverRefusalSentence(reason)).toBe(sentence)
  })

  it('covers exactly six refusal reasons', () => {
    expect(SENTENCES).toHaveLength(6)
    expect(new Set(SENTENCES.map(([reason]) => reason)).size).toBe(6)
  })
})
