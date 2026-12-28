import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, it, expect } from 'vitest'

import { declaredValue, leafRules } from '../design-system/css-token-test-support'

// jsdom applies no stylesheets, so the width of the flyout is read out of the CSS as text. The
// journey that calibrates an underlay twice looks at the drawn flyout.
const css = readFileSync(resolve(process.cwd(), 'editor/plan/underlay-menu.css'), 'utf8')

function declared(selector: string, property: string): string | undefined {
  const rule = leafRules(css).find((candidate) => candidate.selector === selector)
  return declaredValue(rule?.body ?? '', property)
}

// The tool rail is narrower than the flyout would like to be, and it cuts off what reaches past it.
describe('underlay-menu.css', () => {
  it('spans the panel with the menu, so that the flyout has the width of the panel to fill', () => {
    expect(declared('.underlay-menu', 'display')).toBe('flex')
  })

  it('holds the flyout between the two sides of the menu', () => {
    expect(declared('.underlay-menu__list', 'left')).toBe('0')
    expect(declared('.underlay-menu__list', 'right')).toBe('0')
    expect(declared('.underlay-menu__list', 'min-width')).toBeUndefined()
  })

  it('keeps the flyout from growing past its own width in a wide panel', () => {
    expect(declared('.underlay-menu__list', 'max-width')).toBe('14rem')
  })

  it('lets the row of an image get narrower than its opacity slider would make it', () => {
    expect(declared('.underlay-menu__list fieldset', 'min-width')).toBe('0')
  })
})
