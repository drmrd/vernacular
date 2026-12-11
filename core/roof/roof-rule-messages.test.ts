import { describe, expect, it } from 'vitest'
import { checkedRoof } from './roof-rules'
import { sampleRoof } from './roof-samples-test-support'

describe('checkedRoof outline messages', () => {
  it('names a roof, not another owner, when the outline has too few edges', () => {
    const roof = sampleRoof({}, { outline: sampleRoof().outline.slice(0, 2) })

    expect(() => checkedRoof(roof)).toThrow('A roof needs at least three edges')
  })
})
