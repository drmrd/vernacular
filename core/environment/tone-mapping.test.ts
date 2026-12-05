import { describe, expect, it } from 'vitest'
import { parseHex } from '../color/hex'
import { preToneMapBackdropFor, toneMappingOperatorFor } from './tone-mapping'
import {
  displayChannelsOf,
  displayedChannelsAfterNeutral,
  largestChannelGap,
  linearLightOf,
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

const isUsableBackdrop = (channels: readonly number[]) =>
  channels.every((channel) => Number.isFinite(channel) && channel >= 0)

const hexCubeOf = (codes: readonly number[]) => {
  const hexOf = (code: number) => code.toString(16).padStart(2, '0')
  return codes.flatMap((red) =>
    codes.flatMap((green) => codes.map((blue) => `#${hexOf(red)}${hexOf(green)}${hexOf(blue)}`)),
  )
}

describe('preToneMapBackdropFor', () => {
  // Readings of the uncompensated colors: the committed harness baseline and a live capture.
  it.each([
    ['#1b2a3a', [2, 30, 50]],
    ['#fbf7ef', [238, 234, 227]],
  ])('models the renderer: uncompensated %s reads as %j', (hex, captured) => {
    const shown = displayedChannelsAfterNeutral(linearLightOf(hex as string)).map(Math.round)

    expect(shown).toEqual(captured)
  })

  it.each([
    ['the drafting paper token', '#fbf7ef'],
    ['the preview theme paper', '#f7f6f2'],
    ['a dark blue in the toe of the curve', '#1b2a3a'],
    ['a mid gray, with the flat offset and no compression', '#808080'],
    ['a light gray just under the compression start', '#e0e0e0'],
    ['a light gray just over it', '#e2e2e2'],
    ['black', '#000000'],
  ])(
    'draws %s as itself once Neutral tone mapping has run, within half an 8-bit step',
    (_name, display) => {
      const shown = displayedChannelsAfterNeutral(preToneMapBackdropFor(parseHex(display)))

      expect(largestChannelGap(shown, displayChannelsOf(display))).toBeLessThanOrEqual(0.5)
    },
  )

  it('draws white as white within half an 8-bit step', () => {
    const shown = displayedChannelsAfterNeutral(preToneMapBackdropFor(parseHex('#ffffff')))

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
      const channels = preToneMapBackdropFor(parseHex(display))

      expect(isUsableBackdrop(channels)).toBe(true)
    },
  )

  it('returns finite, non-negative channels for every color on a coarse sweep of the 8-bit cube', () => {
    const codes = [0, 51, 102, 153, 204, 238, 254, 255]
    const unusable = hexCubeOf(codes).filter(
      (hex) => !isUsableBackdrop(preToneMapBackdropFor(parseHex(hex))),
    )

    expect(unusable).toEqual([])
  })

  it('lifts the paper above the display white so the tone-mapped result is not darkened', () => {
    const [red] = preToneMapBackdropFor(parseHex('#fbf7ef'))

    expect(red).toBeGreaterThan(1)
  })

  it('takes display sRGB channels from 0 to 1 rather than a hex string', () => {
    const paper = { r: 251 / 255, g: 247 / 255, b: 239 / 255 }

    const shown = displayedChannelsAfterNeutral(preToneMapBackdropFor(paper))

    expect(largestChannelGap(shown, displayChannelsOf('#fbf7ef'))).toBeLessThanOrEqual(0.5)
  })
})
