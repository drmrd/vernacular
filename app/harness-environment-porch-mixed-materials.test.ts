import { describe, expect, it } from 'vitest'
import { resolveHarnessScene } from './harness-environment'

describe('the stoop of mixed materials', () => {
  it('resolves porch-mixed-materials to its own geometry fixture', () => {
    expect(resolveHarnessScene('porch-mixed-materials')).toBe('porch-mixed-materials')
  })
})
