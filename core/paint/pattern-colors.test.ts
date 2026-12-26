import { describe, expect, it } from 'vitest'
import { shadowColor } from '../color/operations'
import { colorFromHex } from '../color/color'
import { builtinCladdingPatterns } from '../registries/claddings'
import { patternInColor, type PatternFinish } from './pattern-colors'

const OLD_FIELD = colorFromHex('#8a3b2e')
const LINE = colorFromHex('#2f5d50')
const THIRD = colorFromHex('#d9c27a')
const CHOSEN = colorFromHex('#3b6f9d', 'Harbor')
const SCALE_MM = 321

const WOOD_CLADDINGS = Object.values(builtinCladdingPatterns.entries)
  .filter((cladding) => cladding.material === 'wood')
  .map((cladding) => cladding.id)

function finish(patternId: string, colors: PatternFinish['colors']): PatternFinish {
  return { kind: 'pattern', patternId, scale: SCALE_MM, colors }
}

describe('patternInColor', () => {
  it('keeps the id, the scale, and the line color of a slate roof', () => {
    expect(patternInColor(finish('slate', [OLD_FIELD, LINE]), CHOSEN)).toEqual(
      finish('slate', [CHOSEN, LINE]),
    )
  })

  it.each(WOOD_CLADDINGS)('makes the line of %s the shadow of the new color', (patternId) => {
    expect(patternInColor(finish(patternId, [OLD_FIELD, LINE]), CHOSEN)).toEqual(
      finish(patternId, [CHOSEN, shadowColor(CHOSEN)]),
    )
  })

  it('keeps the mortar of coursed stone', () => {
    expect(patternInColor(finish('coursed-stone', [OLD_FIELD, LINE]), CHOSEN)).toEqual(
      finish('coursed-stone', [CHOSEN, LINE]),
    )
  })

  it('keeps the one color of stucco as one color', () => {
    expect(patternInColor(finish('stucco', [OLD_FIELD]), CHOSEN)).toEqual(
      finish('stucco', [CHOSEN]),
    )
  })

  it('keeps every other color of a pattern that no registry holds', () => {
    expect(patternInColor(finish('no-such-pattern', [OLD_FIELD, LINE, THIRD]), CHOSEN)).toEqual(
      finish('no-such-pattern', [CHOSEN, LINE, THIRD]),
    )
  })

  it('leaves the given treatment as it was', () => {
    const given = finish('clapboard', [OLD_FIELD, LINE])

    patternInColor(given, CHOSEN)

    expect(given).toEqual(finish('clapboard', [OLD_FIELD, LINE]))
  })
})
