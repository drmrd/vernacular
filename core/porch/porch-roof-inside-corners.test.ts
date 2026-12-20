import { describe, expect, it } from 'vitest'
import { wrapAroundPorch } from './porch-inside-corner-samples-test-support'
import { porchRoof } from './porch-roof'

describe('porchRoof of a porch whose roof is more than one body', () => {
  it('gives no roof for a wrap-around porch, which has two bodies', () => {
    expect(porchRoof(wrapAroundPorch())).toBeUndefined()
  })
})
