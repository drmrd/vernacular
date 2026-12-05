import { describe, it, expect } from 'vitest'
import { DEFAULT_DRAFTING_BACKDROP, resolveDraftingBackdrop } from './drafting-backdrop'

const TOKEN = '--color-canvas-drafting-backdrop'

describe('resolveDraftingBackdrop', () => {
  it('uses the value the drafting backdrop token reads', () => {
    const vars = new Map([[TOKEN, '#faf6ee']])

    expect(resolveDraftingBackdrop((name) => vars.get(name) ?? '')).toBe('#faf6ee')
  })

  it('trims the whitespace a custom property read leaves around its value', () => {
    expect(resolveDraftingBackdrop(() => '  #faf6ee\n')).toBe('#faf6ee')
  })

  it.each(['', '   '])('falls back to the default paper when the token reads %j', (blank) => {
    expect(resolveDraftingBackdrop(() => blank)).toBe(DEFAULT_DRAFTING_BACKDROP)
  })
})
