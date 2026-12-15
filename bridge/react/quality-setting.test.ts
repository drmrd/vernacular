import { describe, expect, it } from 'vitest'
import { QUALITY_SETTING } from './quality-setting'

describe('the 3D quality setting', () => {
  it('is named renderQuality and follows the device by default', () => {
    expect(QUALITY_SETTING.name).toBe('renderQuality')
    expect(QUALITY_SETTING.defaultValue).toBe('automatic')
  })

  it('takes each of the three choices as it is', () => {
    expect(QUALITY_SETTING.parse('automatic')).toBe('automatic')
    expect(QUALITY_SETTING.parse('full')).toBe('full')
    expect(QUALITY_SETTING.parse('plain')).toBe('plain')
  })

  it('refuses any value that is not one of the three choices', () => {
    const refused: unknown[] = ['ultra', 'Full', '', 1, true, null, { level: 'full' }]
    for (const value of refused) {
      expect(QUALITY_SETTING.parse(value)).toBeUndefined()
    }
  })
})
