import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, it, expect } from 'vitest'

const css = readFileSync(resolve(process.cwd(), 'editor/shell/status-bar.css'), 'utf8')

describe('status-bar.css', () => {
  it('keeps digits the same width in the footer coordinate readout', () => {
    // Each coordinate slot reserves its own width (see the slot rules below), so
    // the .status-bar__coords rule only has to keep every digit the same width.
    const block = css.match(/\.status-bar__coords\s*\{[^}]*\}/)?.[0] ?? ''
    expect(block).not.toBe('')
    expect(block).toMatch(/font-variant-numeric:\s*tabular-nums/)
  })

  it('stacks each coordinate slot live text and reserve ghosts in one grid area', () => {
    // The slot is as wide as its widest reserve ghost, whatever the live value
    // is, so the readout never shifts the Snap and Units controls.
    const slot = css.match(/\.status-bar__coords-slot\s*\{[^}]*\}/)?.[0] ?? ''
    const children = css.match(/\.status-bar__coords-slot\s*>\s*\*\s*\{[^}]*\}/)?.[0] ?? ''
    const ghost = css.match(/\.status-bar__coords-ghost\s*\{[^}]*\}/)?.[0] ?? ''
    const magnitude = css.match(/\.status-bar__coords-magnitude\s*\{[^}]*\}/)?.[0] ?? ''
    expect(slot).toMatch(/display:\s*inline-grid/)
    expect(slot).toMatch(/white-space:\s*nowrap/)
    expect(slot).toMatch(/font-variant-numeric:\s*tabular-nums/)
    expect(children).toMatch(/grid-area:\s*1\s*\/\s*1/)
    expect(ghost).toMatch(/visibility:\s*hidden/)
    expect(magnitude).toMatch(/justify-items:\s*end/)
  })

  it('presents the tool readout as a static readout rather than a control', () => {
    // The footer status bar mixes static readouts (the "Tool: Select" readout
    // and the live coordinates) with controls (Snap, Units, and the floor
    // tabs). They share the same muted type, so a user cannot tell which
    // respond to a click. The Tool readout is static, yet sitting among
    // clickable items it can look interactive. The .status-bar__tool rule must
    // declare cursor: default so the readout does not invite a click; it stays
    // muted via the inherited .status-bar color.
    const block = css.match(/\.status-bar__tool\s*\{[^}]*\}/)?.[0] ?? ''
    expect(block).not.toBe('')
    expect(block).toMatch(/cursor:\s*default/)
  })
})
