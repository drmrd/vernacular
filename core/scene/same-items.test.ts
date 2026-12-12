import { describe, expect, it } from 'vitest'
import { sameItems } from './same-items'

describe('sameItems', () => {
  const first = { name: 'first' }
  const second = { name: 'second' }

  it('is true for arrays holding the same items in the same order', () => {
    expect(sameItems([first, second], [first, second])).toBe(true)
  })

  it('is false when one item differs, even if it is equal by value', () => {
    expect(sameItems([first, second], [first, { ...second }])).toBe(false)
  })

  it('is false when only the first item differs', () => {
    expect(sameItems([first, second], [{ ...first }, second])).toBe(false)
  })

  it('is false when the items come in a different order', () => {
    expect(sameItems([first, second], [second, first])).toBe(false)
  })

  it('is false when one array is a longer extension of the other', () => {
    expect(sameItems([first], [first, second])).toBe(false)
    expect(sameItems([first, second], [first])).toBe(false)
  })
})
