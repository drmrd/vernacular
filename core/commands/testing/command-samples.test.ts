import { describe, expect, it } from 'vitest'
import { COMMAND_SAMPLES } from './command-samples'
import { fullRegistry } from './sample-results'

describe('the command samples', () => {
  it('hold one sample for each registered command and none for another type', () => {
    expect(Object.keys(COMMAND_SAMPLES).sort()).toEqual([...fullRegistry().types()].sort())
  })
})
