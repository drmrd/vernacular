import { describe, expect, it } from 'vitest'
import { DEFAULT_GHOST_COLOR, resolveGhostColor } from './ghost-color'

const TOKEN = '--color-canvas-ghost'

const readingToken = (value: string) => (name: string) => (name === TOKEN ? value : '')

describe('resolveGhostColor', () => {
  it('makes the translucent token opaque, because the 3D ghost carries its own opacity', () => {
    expect(resolveGhostColor(readingToken('rgba(200, 183, 143, 0.45)'))).toBe('rgb(200, 183, 143)')
  })

  it('leaves an opaque value as it reads, trimmed of the whitespace a custom property leaves', () => {
    expect(resolveGhostColor(readingToken('  #336699\n'))).toBe('#336699')
  })

  it.each(['', '   '])('falls back to the default ghost color when the token reads %j', (blank) => {
    expect(resolveGhostColor(readingToken(blank))).toBe(DEFAULT_GHOST_COLOR)
  })
})
