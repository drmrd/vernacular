import { describe, expect, it } from 'vitest'
import { harnessRevisit } from './scene-harness-revisit'

describe('harnessRevisit', () => {
  it('reads the first and the other fixture from the scene and revisit parameters', () => {
    const params = new URLSearchParams('scene=shell&revisit=furniture')

    expect(harnessRevisit(params)).toEqual({ first: 'shell', other: 'furniture' })
  })

  it('is null with no revisit parameter', () => {
    expect(harnessRevisit(new URLSearchParams('scene=shell'))).toBeNull()
  })

  it('is null when the revisit fixture is unknown', () => {
    expect(harnessRevisit(new URLSearchParams('scene=shell&revisit=nowhere'))).toBeNull()
  })

  it('is null when the scene fixture is unknown', () => {
    expect(harnessRevisit(new URLSearchParams('scene=nowhere&revisit=shell'))).toBeNull()
  })

  it('is null when both names are the same fixture', () => {
    expect(harnessRevisit(new URLSearchParams('scene=shell&revisit=shell'))).toBeNull()
  })
})
