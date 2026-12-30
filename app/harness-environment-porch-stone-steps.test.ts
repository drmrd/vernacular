import { describe, expect, it } from 'vitest'
import { resolveHarnessScene } from './harness-environment'

describe('the porch with stone steps', () => {
  it('resolves porch-stone-steps to its own geometry fixture', () => {
    expect(resolveHarnessScene('porch-stone-steps')).toBe('porch-stone-steps')
  })
})
