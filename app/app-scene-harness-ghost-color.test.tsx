import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { App } from './app'
import { servePublicFiles } from './serve-public-files-test-support'

const seenGhostColors = vi.hoisted((): Array<string | undefined> => [])

vi.mock('../bridge', async (importOriginal) => {
  const original = await importOriginal<typeof import('../bridge')>()
  function GhostColorProbe({ ghostColor }: { ghostColor?: string }) {
    seenGhostColors.push(ghostColor)
    return null
  }
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the export name of the module
  return { ...original, SceneHarnessView: GhostColorProbe }
})

const HARNESS_SEARCH = '?fixture=scene-harness&scene=porch-steps-ghost'
const OPAQUE_HEX_COLOR = /^#[0-9a-f]{6}$/i

describe('the scene harness in the application, for a baseline of the placement ghost', () => {
  let originalAddress = ''

  beforeEach(() => {
    originalAddress = window.location.pathname + window.location.search + window.location.hash
    window.history.replaceState(null, '', `/${HARNESS_SEARCH}`)
    seenGhostColors.length = 0
    vi.stubGlobal('fetch', servePublicFiles())
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    window.history.replaceState(null, '', originalAddress)
  })

  it('hands the harness a fixed, opaque ghost color, as it hands the drafting paper color', () => {
    render(<App />)

    expect(seenGhostColors.at(-1)).toMatch(OPAQUE_HEX_COLOR)
  })

  it('hands the harness the same ghost color on every render, so a baseline does not drift', () => {
    const view = render(<App />)
    const first = seenGhostColors.at(-1)
    expect(first).toMatch(OPAQUE_HEX_COLOR)

    view.rerender(<App />)

    expect(seenGhostColors.at(-1)).toBe(first)
    expect(new Set(seenGhostColors).size).toBe(1)
  })
})
