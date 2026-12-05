import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, it, expect } from 'vitest'

const css = readFileSync(resolve(process.cwd(), 'bridge/react/scene-nav-toolbar.css'), 'utf8')

describe('scene-nav-toolbar.css', () => {
  it('contains no raw hex color values, only semantic tokens', () => {
    const hex = css.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []
    expect(hex).toEqual([])
  })

  it('seats the toolbar on the panel surface like the 2D shell chrome', () => {
    expect(css).toMatch(/\.scene-nav-toolbar\b/)
    expect(css).toContain('var(--color-surface-panel)')
    expect(css).toContain('var(--color-border)')
    expect(css).toContain('var(--radius-md)')
  })

  it('marks the active camera mode with the brass indicator token', () => {
    expect(css).toContain('.scene-nav-toolbar__mode')
    expect(css).toContain('var(--color-indicator)')
  })

  it('styles the reset and preset buttons as muted toolbar buttons', () => {
    expect(css).toContain('.scene-nav-toolbar__btn')
    expect(css).toContain('var(--color-text-muted)')
    expect(css).toContain('var(--color-surface-active)')
  })

  it('expresses the grouped tier hierarchy via cluster classes spaced with space tokens', () => {
    expect(css).toContain('.scene-nav-toolbar__primary')
    expect(css).toContain('.scene-nav-toolbar__secondary')

    const clusterRules = css.match(/\.scene-nav-toolbar__(?:primary|secondary)\b[^{]*\{[^}]*\}/g)
    expect(clusterRules).not.toBeNull()
    const clusterCss = (clusterRules ?? []).join('\n')
    expect(clusterCss).toMatch(/var\(--space-/)
    expect(clusterCss).not.toMatch(/gap:\s*\d/)
  })

  it('styles no environment cluster, since the toolbar no longer has one', () => {
    expect(css).not.toContain('.scene-nav-toolbar__environment')
  })

  it('lets the toolbar shrink below its content height and scroll internally, so the camera pane below it can keep its min-height share', () => {
    const toolbar = css.match(/\.scene-nav-toolbar\s*\{[^}]*\}/)?.[0] ?? ''

    expect(toolbar).not.toBe('')
    expect(toolbar).toMatch(/min-height:\s*0/)
    expect(toolbar).toMatch(/overflow-y:\s*auto/)
  })

  it('gives the 3D nav buttons and mode pills a 40px minimum target height', () => {
    const btn = ruleBody('.scene-nav-toolbar__btn') ?? ''
    const mode = css.match(/\.scene-nav-toolbar__mode\s*\{[^}]*\}/)?.[0] ?? ''

    expect(btn).not.toBe('')
    expect(mode).not.toBe('')

    expect(btn).toMatch(/min-height:\s*var\(--size-target-min\)/)
    expect(btn).not.toMatch(/height:\s*28px/)

    expect(mode).toMatch(/min-height:\s*var\(--size-target-min\)/)
  })
})

/*
 * Arris hover states brighten a border rather than blooming a glow (the Arris spec,
 * section 8), so the scoped hover rule cancels the fill the shipped language paints.
 * Cancelling a background says nothing about a label, and the declaration that
 * reversed the label onto that fill is still in force at a lower specificity. Left
 * alone, the label keeps reversing to the ground while the ground behind it is that
 * same ground, which reads as an empty control. This is the lesson ADR-0163's
 * addendum ends on: a rule that cancels a fill owes an answer about the label.
 *
 * The design system's cascade scanner cannot catch this one. It resolves the ground
 * from the control's own box or from the impression drawn into its pseudo-element,
 * and a toolbar button that cancels its fill has neither: what shows through is the
 * toolbar surface. So the pairing is asserted here instead.
 *
 * This file reads the stylesheet as text rather than importing a design-system
 * helper, because bridge/ may not import from editor/ (rule 1).
 */

const ARRIS_SCOPE = "[data-design-language='arris']"
const HOVERED_TOGGLE = `${ARRIS_SCOPE} .scene-nav-toolbar__btn:hover:not([aria-disabled='true'])`

// Every rule in this stylesheet is introduced by a comment, and a comment reads as
// part of the next rule's selector to any regex simple enough to live here.
const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '')

/**
 * Every rule in the stylesheet, in source order.
 *
 * This is a reader, not a parser. It assumes what this stylesheet actually contains:
 * mostly single selectors, no ids, and no pseudo-elements. A grouped selector or an
 * id would be read or scored wrongly and nothing here would say so. An at-rule's
 * wrapper is skipped, so a rule inside one reads as unconditional unless the caller
 * passes only that at-rule's contents. Whitespace inside a selector collapses to one
 * space, so a selector that prettier splits over two lines still reads as one.
 */
function allRules(source = withoutComments): { selector: string; body: string }[] {
  return [...source.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((match) => ({
    selector: (match[1] ?? '').replace(/\s+/g, ' ').trim(),
    body: match[2] ?? '',
  }))
}

/** The body of the rule opened by exactly this selector. */
function ruleBody(selector: string): string | undefined {
  return allRules().find((rule) => rule.selector === selector)?.body
}

function declaredValue(body: string, property: string): string | undefined {
  const match = body.match(new RegExp(`(?:^|;)\\s*${property}\\s*:\\s*([^;]+)`))
  return match?.[1]?.trim()
}

describe('the compact reveal-interior group', () => {
  it('keeps the reveal-interior group compact enough to share the first toolbar row', () => {
    const segment = ruleBody('.scene-nav-toolbar__modes--compact .scene-nav-toolbar__mode') ?? ''
    const caption = ruleBody('.scene-nav-toolbar__modes--compact .scene-nav-toolbar__caption') ?? ''

    expect(declaredValue(segment, 'padding')).toBe('0.15rem var(--space-1)')
    expect(declaredValue(segment, 'font-size')).toBe('0.75rem')
    expect(declaredValue(caption, 'font-size')).toBe('0.75rem')
  })

  it('hides text visually while keeping it in the accessibility tree', () => {
    const hidden = ruleBody('.scene-nav-toolbar__hidden-text') ?? ''

    expect(declaredValue(hidden, 'clip-path')).toBe('inset(50%)')
    expect(declaredValue(hidden, 'position')).toBe('absolute')
    expect(declaredValue(hidden, 'display')).not.toBe('none')
  })
})

describe('the secondary tier of the 3D navigation toolbar', () => {
  it('keeps the secondary-tier buttons compact enough that the presets, scene objects, and display options share one toolbar row', () => {
    const button = ruleBody('.scene-nav-toolbar__secondary .scene-nav-toolbar__btn') ?? ''

    expect(declaredValue(button, 'padding')).toBe('0 var(--space-1)')
  })
})

describe('the 3D navigation toolbar button states', () => {
  it('styles an unavailable button by aria-disabled alone, never by the native disabled state', () => {
    const disabledSelectors = allRules()
      .map((rule) => rule.selector)
      .filter((selector) => selector.includes('.scene-nav-toolbar__btn:disabled'))

    expect(disabledSelectors).toEqual([])
  })
})

describe('the Arris 3D navigation toolbar', () => {
  it('brightens the hovered button border instead of blooming its fill', () => {
    const hover = ruleBody(HOVERED_TOGGLE)

    expect(hover, `no Arris-scoped rule for ${HOVERED_TOGGLE}`).toBeDefined()
    expect(
      declaredValue(hover ?? '', 'background'),
      'hover brightens a border and never blooms a fill (the spec, section 8)',
    ).toBe('transparent')
    expect(declaredValue(hover ?? '', 'border-color')).toBe('var(--color-text)')
  })

  it('restates the label on the rule that cancels the hover fill', () => {
    const hover = ruleBody(HOVERED_TOGGLE) ?? ''

    expect(
      declaredValue(hover, 'color'),
      `The shipped hover rule reverses the label onto the fill it paints. This rule ` +
        `takes the fill away, so it owes an answer about the label: without one the ` +
        `label keeps reversing to the ground it is now sitting on.`,
    ).toBe('var(--color-text)')
  })
})

/*
 * The rule above cancels the hover fill, and it outranks the pressed rule it shares
 * every property with, so on its own it takes the impression away from a toggle that
 * is both pressed and hovered: the ink fill, the indicator border, and the reversed
 * label all go, and an active toggle becomes indistinguishable from an inactive one
 * under the pointer. A declaration read on its own terms cannot show that. These
 * resolve the cascade for a state instead, the way the design system's scanner does,
 * and assert on what actually wins.
 */

/** Specificity as one number, since these selectors carry no ids or element names. */
function specificity(selector: string): number {
  const count = (pattern: RegExp): number => (selector.match(pattern) ?? []).length
  return count(/\.[\w-]+/g) + count(/\[[^\]]*\]/g) + count(/:[a-z-]+(\([^)]*\))?/g)
}

/**
 * The declaration the cascade lands on for a state: the strongest specificity among
 * the rules that apply, and the last one in source order on a tie.
 */
function winning(applying: string[], property: string): string | undefined {
  let winner: string | undefined
  let strongest = -1
  for (const rule of allRules().filter((candidate) => applying.includes(candidate.selector))) {
    const value = declaredValue(rule.body, property)
    if (value !== undefined && specificity(rule.selector) >= strongest) {
      strongest = specificity(rule.selector)
      winner = value
    }
  }
  return winner
}

// Every rule that applies to a toggle which is pressed and hovered at once.
const PRESSED_AND_HOVERED = [
  '.scene-nav-toolbar__btn',
  ".scene-nav-toolbar__btn:hover:not([aria-disabled='true'])",
  ".scene-nav-toolbar__btn[aria-pressed='true']",
  HOVERED_TOGGLE,
  `${ARRIS_SCOPE} .scene-nav-toolbar__btn[aria-pressed='true']:hover:not([aria-disabled='true'])`,
]

describe('an Arris toggle that is pressed and hovered at once', () => {
  it('keeps the impression the pressed state paints', () => {
    expect(
      winning(PRESSED_AND_HOVERED, 'background'),
      `The scoped hover rule cancels the fill and outranks the pressed rule, so a ` +
        `pressed toggle under the pointer loses the impression that says it is active.`,
    ).toBe('var(--color-surface-active)')
    expect(winning(PRESSED_AND_HOVERED, 'border-color')).toBe('var(--color-indicator)')
    expect(winning(PRESSED_AND_HOVERED, 'color')).toBe('var(--color-on-surface-active)')
  })
})

const FORCED_COLORS_BLOCK = /@media\s*\(forced-colors:\s*active\)\s*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g
const SYSTEM_COLOR = /\b(?:Highlight|SelectedItem|CanvasText|ButtonText)\b/

describe('the 3D navigation toolbar in forced colors', () => {
  it('shows the pressed reveal-interior state in forced colors', () => {
    const forced = [...withoutComments.matchAll(FORCED_COLORS_BLOCK)]
      .map((match) => match[1] ?? '')
      .join('\n')
    const pressed = allRules(forced).filter((rule) =>
      rule.selector.split(/\s*,\s*/).includes(".scene-nav-toolbar__mode[aria-pressed='true']"),
    )
    const marks = pressed.flatMap((rule) =>
      ['border', 'border-color', 'background', 'background-color'].map(
        (property) => declaredValue(rule.body, property) ?? '',
      ),
    )

    expect(
      marks.filter((value) => SYSTEM_COLOR.test(value)),
      'forced colors replace author colors, so the pressed segment needs a system color',
    ).not.toEqual([])
  })
})
