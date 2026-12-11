import { describe, it, expect } from 'vitest'
import { OPEN_IN_DRAFTING_SETTING } from './open-in-drafting-setting'

describe('the open in drafting setting', () => {
  it('is named open-3d-view-in-drafting and is off by default', () => {
    expect(OPEN_IN_DRAFTING_SETTING.name).toBe('open-3d-view-in-drafting')
    expect(OPEN_IN_DRAFTING_SETTING.defaultValue).toBe(false)
  })

  it('takes a boolean as it is', () => {
    expect(OPEN_IN_DRAFTING_SETTING.parse(true)).toBe(true)
    expect(OPEN_IN_DRAFTING_SETTING.parse(false)).toBe(false)
  })

  it('refuses any value that is not a boolean', () => {
    const refused: unknown[] = ['true', 1, 0, null, { open: true }]
    for (const value of refused) {
      expect(OPEN_IN_DRAFTING_SETTING.parse(value)).toBeUndefined()
    }
  })
})
