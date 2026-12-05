import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, it, expect } from 'vitest'

import {
  ARRIS_DARK_SCOPE,
  ARRIS_SCOPE,
  blockBodies,
  declarationsIn,
  resolveColor,
} from './css-token-test-support'

const arrisCss = readFileSync(
  resolve(process.cwd(), 'editor/design-system/tokens-arris.css'),
  'utf8',
)

const light = declarationsIn(blockBodies(arrisCss, ARRIS_SCOPE)[0] ?? '')
const dark = new Map([
  ...light,
  ...declarationsIn(blockBodies(arrisCss, ARRIS_DARK_SCOPE)[0] ?? ''),
])

describe('Arris drafting backdrop', () => {
  it('shows drafting on the same paper in both appearances, as the shipped layer does', () => {
    const paper = resolveColor('--rag-vellum', light)

    expect(resolveColor('--color-canvas-drafting-backdrop', light)).toBe(paper)
    expect(resolveColor('--color-canvas-drafting-backdrop', dark)).toBe(paper)
  })
})
