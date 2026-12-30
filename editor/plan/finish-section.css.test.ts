import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, it, expect } from 'vitest'

const css = readFileSync(resolve(process.cwd(), 'editor/plan/finish-section.css'), 'utf8')

const ruleFor = (selector: RegExp): string => css.match(selector)?.[0] ?? ''

// jsdom has no line heights, so the style text stands in for a measurement.
describe('finish-section.css', () => {
  it('keeps the height of two lines for a line of text marked as such', () => {
    const rule = ruleFor(/\.finish-section__hint--two-lines\s*\{[^}]*\}/)

    expect(rule).toMatch(/min-height:\s*2lh/)
  })

  it('leaves every other line of text at its own height', () => {
    const rule = ruleFor(/\.finish-section__hint\s*\{[^}]*\}/)

    expect(rule).not.toBe('')
    expect(rule).not.toMatch(/min-height/)
  })

  it('takes an empty status line out of the column, and does not hide it', () => {
    const rule = ruleFor(/\.finish-section__status:empty\s*\{[^}]*\}/)

    expect(rule).toMatch(/position:\s*absolute/)
    expect(rule).not.toMatch(/display:/)
  })
})
