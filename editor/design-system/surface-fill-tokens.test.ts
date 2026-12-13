import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, it, expect } from 'vitest'

import { contrastRatio } from '../../core'
import {
  ARRIS_DARK_SCOPE,
  ARRIS_SCOPE,
  blockBodies,
  declarationsIn,
  resolveColor,
} from './css-token-test-support'

const read = (file: string): string =>
  readFileSync(resolve(process.cwd(), 'editor/design-system', file), 'utf8')

const shipped = read('tokens.css')
const arris = read('tokens-arris.css')

const block = (css: string, selector: string): Map<string, string> =>
  declarationsIn(blockBodies(css, selector)[0] ?? '')

const merged = (...layers: Map<string, string>[]): Map<string, string> =>
  new Map(layers.flatMap((layer) => [...layer]))

const light = block(shipped, ':root')
const dark = merged(light, block(shipped, "[data-theme='dark']"))
const arrisLight = merged(light, block(arris, ARRIS_SCOPE))
const arrisDark = merged(dark, block(arris, ARRIS_SCOPE), block(arris, ARRIS_DARK_SCOPE))

const themes: [string, Map<string, string>][] = [
  ['light', light],
  ['dark', dark],
  ['arris light', arrisLight],
  ['arris dark', arrisDark],
]

// A color's relative lightness, read as its contrast against black.
const lightness = (token: string, vars: Map<string, string>): number =>
  contrastRatio(resolveColor(token, vars), '#000000')

const blocks: [string, Map<string, string>][] = [
  ['light', block(shipped, ':root')],
  ['dark', block(shipped, "[data-theme='dark']")],
  ['arris light', block(arris, ARRIS_SCOPE)],
  ['arris dark', block(arris, ARRIS_DARK_SCOPE)],
]

describe('the canvas surface fill color', () => {
  it.each(blocks)('is declared in its own %s theme block', (_name, declarations) => {
    expect(declarations.has('--color-canvas-surface-fill')).toBe(true)
  })

  it.each(themes)('differs from the room fill and the poche in the %s theme', (_name, vars) => {
    const surface = resolveColor('--color-canvas-surface-fill', vars)

    expect(surface).toMatch(/^#[0-9a-f]{3,8}$/i)
    expect(surface).not.toBe(resolveColor('--color-canvas-room-fill', vars))
    expect(surface).not.toBe(resolveColor('--color-canvas-poche', vars))
  })

  it.each(themes)(
    'lies between the room fill and the poche in lightness in the %s theme',
    (_name, vars) => {
      const surface = lightness('--color-canvas-surface-fill', vars)
      const room = lightness('--color-canvas-room-fill', vars)
      const poche = lightness('--color-canvas-poche', vars)

      expect(surface).toBeGreaterThan(Math.min(room, poche))
      expect(surface).toBeLessThan(Math.max(room, poche))
    },
  )
})
