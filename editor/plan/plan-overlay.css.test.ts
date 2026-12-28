import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, it, expect } from 'vitest'

const css = readFileSync(resolve(process.cwd(), 'editor/plan/plan-overlay.css'), 'utf8')

describe('plan-overlay.css', () => {
  it('routes the proxy focus ring through the focus-ring token', () => {
    // The keyboard-and-screen-reader proxies show only their focus ring, and it
    // must clear the 3:1 WCAG UI-contrast floor against the light plan canvas. A
    // hard-coded orange (#f97316) reads at 2.62:1 on the canvas fill and is not
    // theme-aware. Routing the outline through --color-focus-ring (ink-900 on the
    // light canvas = 11.77:1, brass on the dark canvas) clears the floor and tracks
    // the theme instead of restating a fixed orange.
    const ring = css.match(/\.plan-overlay__proxy:focus-visible\s*\{[^}]*\}/)?.[0] ?? ''
    expect(ring).not.toBe('')
    expect(ring).toMatch(/outline:[^;]*var\(--color-focus-ring\)/)
    expect(ring).not.toMatch(/#f97316/i)
  })

  it('routes the focus ring of a handle proxy through the focus-ring token', () => {
    // The handle proxies are keyboard targets like the entity proxies, so a keyboard user must see
    // which handle holds the focus, in the same token and so with the same contrast.
    const ring = css.match(/\.plan-overlay__handle:focus-visible\s*\{[^}]*\}/)?.[0] ?? ''
    expect(ring).not.toBe('')
    expect(ring).toMatch(/outline:[^;]*var\(--color-focus-ring\)/)
  })

  it('sizes the plan stage to its pane and clips instead of scrolling, with no pixel size', () => {
    // The stage takes the size of the plan area, which the resize observer measures,
    // so the CSS must not state a pixel size. The minimum size is set inline from the
    // stage-size constants, so CSS and code cannot drift. overflow: clip (not hidden or
    // auto) keeps the stage from being a scroll container, so a focused off-stage proxy
    // or a scrollIntoView call cannot move it.
    const stage = css.match(/(?<![-\w])\.plan-stage\s*\{([^}]*)\}/)?.[1] ?? ''
    expect(stage).not.toBe('')
    expect(stage).toMatch(/(?<![-\w])width:\s*100%/)
    expect(stage).toMatch(/(?<![-\w])height:\s*100%/)
    expect(stage).toMatch(/overflow:\s*clip\b/)
    expect(stage).not.toMatch(/(?:width|height):\s*[\d.]+px/)
  })

  it('marks no text when a drag starts on the plan', () => {
    const stage = css.match(/(?<![-\w])\.plan-stage\s*\{([^}]*)\}/)?.[1] ?? ''
    expect(stage).toMatch(/(?<![-\w])user-select:\s*none/)
    expect(stage).toMatch(/-webkit-user-select:\s*none/)
  })

  describe('the ghost of a tool', () => {
    const GHOST_FILL_OPACITY = '0.35'
    const FLOATING_FILL_OPACITY = '0.12'

    /** The declarations, in source order, of every rule whose selector list holds the class. */
    function declarationsOf(className: string, without?: string): [string, string][] {
      const own = new RegExp(`\\.${className}(?![-\\w])`)
      const excluded = without === undefined ? undefined : new RegExp(`\\.${without}(?![-\\w])`)
      const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      return rules
        .filter(([, selectors = '']) =>
          selectors.split(',').some((selector) => own.test(selector) && !excluded?.test(selector)),
        )
        .flatMap(([, , body = '']) => body.split(';'))
        .map((declaration): [string, string] => {
          const [property = '', ...value] = declaration.split(':')
          return [property.trim(), value.join(':').trim()]
        })
        .filter(([property]) => property !== '')
    }

    function lastOf(declarations: [string, string][], property: string): string | undefined {
      return declarations.filter(([name]) => name === property).at(-1)?.[1]
    }

    it('strokes and fills the shapes of a ghost with the ghost color token, faintly', () => {
      const ghost = declarationsOf('plan-overlay__tool-ghost', 'plan-overlay__tool-ghost--floating')

      expect(lastOf(ghost, 'stroke')).toBe('var(--color-canvas-ghost)')
      expect(lastOf(ghost, 'fill')).toBe('var(--color-canvas-ghost)')
      expect(lastOf(ghost, 'fill-opacity')).toBe(GHOST_FILL_OPACITY)
    })

    it('fills a floating ghost more faintly than a snapped one', () => {
      const floating = declarationsOf('plan-overlay__tool-ghost--floating')

      expect(lastOf(floating, 'fill-opacity')).toBe(FLOATING_FILL_OPACITY)
    })

    it('strokes the polylines of a ghost with the ghost color token and fills them with nothing', () => {
      const line = declarationsOf('plan-overlay__tool-ghost-line')

      expect(lastOf(line, 'stroke')).toBe('var(--color-canvas-ghost)')
      expect(lastOf(line, 'fill')).toBe('none')
    })
  })
})
