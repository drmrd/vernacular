import { describe, it, expect } from 'vitest'
import { resolveHarnessScene, HARNESS_GEOMETRY_SCENE_KEYS } from './harness-environment'

describe('the house with a canted bay and a bow window', () => {
  it('resolves bay-and-bow to its own geometry fixture', () => {
    expect(resolveHarnessScene('bay-and-bow')).toBe('bay-and-bow')
  })

  it('lists bay-and-bow among the geometry scene keys', () => {
    expect(HARNESS_GEOMETRY_SCENE_KEYS).toContain('bay-and-bow')
  })
})
