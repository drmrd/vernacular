import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, it, expect } from 'vitest'

const path = resolve(process.cwd(), 'bridge/react/scene-pane-shell.css')
const css = existsSync(path) ? readFileSync(path, 'utf8') : ''

describe('scene-pane-shell.css', () => {
  it('marks no text when a drag starts in the 3D view', () => {
    const pane = css.match(/(?<![-\w])\.scene-camera-pane\s*\{([^}]*)\}/)?.[1] ?? ''
    expect(pane).toMatch(/(?<![-\w])user-select:\s*none/)
    expect(pane).toMatch(/-webkit-user-select:\s*none/)
  })
})
