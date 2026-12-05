import { describe, expect, it } from 'vitest'
import { toneMappingOperatorFor } from './tone-mapping'
import type { ViewStyle } from './environment-state'

describe('toneMappingOperatorFor', () => {
  it('chooses the AgX filmic operator for the daylight style with the color check off', () => {
    const style: ViewStyle = 'daylight'

    expect(toneMappingOperatorFor(style, false)).toBe('agx')
  })

  it('keeps the hue-preserving Neutral operator for the drafting style with the color check off', () => {
    const style: ViewStyle = 'drafting'

    expect(toneMappingOperatorFor(style, false)).toBe('neutral')
  })

  it('forces the Neutral operator in the daylight style when the color check is on', () => {
    const style: ViewStyle = 'daylight'

    expect(toneMappingOperatorFor(style, true)).toBe('neutral')
  })

  it('keeps the Neutral operator in the drafting style when the color check is on', () => {
    const style: ViewStyle = 'drafting'

    expect(toneMappingOperatorFor(style, true)).toBe('neutral')
  })
})
