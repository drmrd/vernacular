import { describe, expect, it } from 'vitest'
import { afterEditVariant, RENDER_VARIANTS } from './render-variants'

describe('the render variant timed after an edit', () => {
  it('is the one building view in the drafting style at full quality, chosen by scope, style, and level', () => {
    const variant = afterEditVariant()

    expect(variant.scope).toBe('building')
    expect(variant.lighting).toBe('drafting')
    expect(variant.quality).toBe('full')
    const sharingBoth = RENDER_VARIANTS.filter(
      (each) =>
        each.scope === variant.scope &&
        each.lighting === variant.lighting &&
        each.quality === variant.quality,
    )
    expect(sharingBoth).toEqual([variant])
  })
})
