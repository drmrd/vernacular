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

const MIN_LIGHT_LINE_CONTRAST = 3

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

const contrastWithRoom = (token: string, vars: Map<string, string>): number =>
  contrastRatio(resolveColor(token, vars), resolveColor('--color-canvas-room-fill', vars))

describe('the canvas light line color', () => {
  it.each(themes)('is set in the %s theme block', (_name, vars) => {
    expect(vars.get('--color-canvas-light-line')).toBeDefined()
  })

  it.each(themes)(
    'reads fainter than the wall but at least 3 to 1 in the %s theme',
    (_name, vars) => {
      const lightLine = contrastWithRoom('--color-canvas-light-line', vars)

      expect(lightLine).toBeLessThan(contrastWithRoom('--color-canvas-wall', vars))
      expect(lightLine).toBeGreaterThanOrEqual(MIN_LIGHT_LINE_CONTRAST)
    },
  )
})
