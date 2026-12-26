import { describe, expect, it } from 'vitest'
import { deleteFailureText } from './card-action-text'

describe('the sentence for a delete that did not happen', () => {
  it('says that the project was closing, not that a save failed, when the delete met a close', () => {
    expect(deleteFailureText({ kind: 'flush-failed' })).toBe(
      'The project was closing at that moment, so nothing was deleted. Try again.',
    )
  })
})
