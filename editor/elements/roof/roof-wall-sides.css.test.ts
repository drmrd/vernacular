import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, it, expect } from 'vitest'

const cssPath = resolve(process.cwd(), 'editor/elements/roof/roof-wall-sides.css')
const css = existsSync(cssPath) ? readFileSync(cssPath, 'utf8') : ''

describe('roof-wall-sides.css', () => {
  it('gives the box of the only eave left the muted, not-allowed look of the other unavailable controls', () => {
    // The box stays focusable and uses aria-disabled instead of the native attribute, so no
    // browser default dims it. The same rule as the field input, the button, and the segmented option.
    const unavailableRule = css.match(/[^{}]*\[aria-disabled='true'\][^{}]*\{[^}]*\}/)?.[0] ?? ''
    expect(unavailableRule).not.toBe('')
    expect(unavailableRule).toMatch(/input\[aria-disabled='true'\]/)
    expect(unavailableRule).toMatch(/color:\s*var\(--color-text-muted\)/)
    expect(unavailableRule).toMatch(/cursor:\s*not-allowed/)
  })
})
