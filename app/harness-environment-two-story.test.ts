import { describe, expect, it } from 'vitest'
import { resolveHarnessScene } from './harness-environment'

describe('the house with a joint between its stories', () => {
  it.each(['story-joint', 'story-joint-interior', 'story-joint-painted'])(
    'resolves %s to itself',
    (key) => {
      expect(resolveHarnessScene(key)).toBe(key)
    },
  )
})

describe('the house with a shed roof over an upper porch', () => {
  it('resolves shed-roof-upper-porch to itself', () => {
    expect(resolveHarnessScene('shed-roof-upper-porch')).toBe('shed-roof-upper-porch')
  })
})

describe('the house in brick below and clapboard above', () => {
  it('resolves masonry-openings to itself', () => {
    expect(resolveHarnessScene('masonry-openings')).toBe('masonry-openings')
  })
})
