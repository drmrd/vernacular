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
