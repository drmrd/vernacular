import { describe, it, expect } from 'vitest'
import { resolveHarnessScene, HARNESS_GEOMETRY_SCENE_KEYS } from './harness-environment'

describe('the house beside an edge courtyard', () => {
  it('resolves edge-courtyard-roof to its own geometry fixture', () => {
    expect(resolveHarnessScene('edge-courtyard-roof')).toBe('edge-courtyard-roof')
  })

  it('lists edge-courtyard-roof among the geometry scene keys', () => {
    expect(HARNESS_GEOMETRY_SCENE_KEYS).toContain('edge-courtyard-roof')
  })
})
