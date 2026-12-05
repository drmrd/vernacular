import { describe, expect, it } from 'vitest'
import { preToneMapBackdropFor, toneMappingOperatorFor } from './tone-mapping'
import {
  displayChannelsOf,
  displayedChannelsAfterNeutral,
  largestChannelGap,
} from './neutral-tone-map-test-support'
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

describe('preToneMapBackdropFor', () => {
  it.each([
    ['the drafting paper token', '#fbf7ef'],
    ['the visual harness background', '#1b2a3a'],
  ])(
    'draws %s as itself once Neutral tone mapping has run, within one 8-bit step',
    (_name, display) => {
      const shown = displayedChannelsAfterNeutral(preToneMapBackdropFor(display))

      expect(largestChannelGap(shown, displayChannelsOf(display))).toBeLessThanOrEqual(1)
    },
  )

  it('draws white as white within half an 8-bit step', () => {
    const shown = displayedChannelsAfterNeutral(preToneMapBackdropFor('#ffffff'))

    expect(largestChannelGap(shown, displayChannelsOf('#ffffff'))).toBeLessThanOrEqual(0.5)
  })

  it.each([
    ['white', '#ffffff'],
    ['a light orange', '#fff0e0'],
    ['a light green', '#c0ffc0'],
    ['a vivid magenta', '#c900e6'],
    ['pure red', '#ff0000'],
  ])(
    'returns finite, non-negative channels for %s, even where Neutral cannot show the color',
    (_name, display) => {
      const channels = preToneMapBackdropFor(display)

      expect(channels.every((channel) => Number.isFinite(channel) && channel >= 0)).toBe(true)
    },
  )

  it('returns finite, non-negative channels for every color on a coarse sweep of the 8-bit cube', () => {
    const codes = [0, 51, 102, 153, 204, 238, 254, 255]
    const hexOf = (code: number) => code.toString(16).padStart(2, '0')
    const unusable = codes
      .flatMap((red) =>
        codes.flatMap((green) =>
          codes.map((blue) => `#${hexOf(red)}${hexOf(green)}${hexOf(blue)}`),
        ),
      )
      .filter(
        (hex) =>
          !preToneMapBackdropFor(hex).every((channel) => Number.isFinite(channel) && channel >= 0),
      )

    expect(unusable).toEqual([])
  })

  it('lifts the paper above the display white so the tone-mapped result is not darkened', () => {
    const [red] = preToneMapBackdropFor('#fbf7ef')

    expect(red).toBeGreaterThan(1)
  })
})
