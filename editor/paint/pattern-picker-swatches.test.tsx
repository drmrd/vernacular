import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  patternFamilyFor,
  rasterPatternSwatch,
  type ProjectCommand,
  type SurfacePattern,
  type SurfaceRef,
} from '../../core'
import { PatternPicker } from './pattern-picker'
import { recordSwatchPaints } from './pattern-swatch-test-support'

const SWATCH_SIZE = { width: 192, height: 128 }

const FLOOR_REF: SurfaceRef = { kind: 'floor', floorId: 'floor-1' }
const SURFACES_WITH_PATTERNS: SurfaceRef[] = [
  FLOOR_REF,
  { kind: 'roof-plane', roofId: 'roof-1' },
  { kind: 'roof-deck', roofId: 'roof-1' },
]
const SURFACES_WITHOUT_PATTERNS: SurfaceRef[] = [
  { kind: 'wall-face', wallId: 'wall-1', side: 'left' },
  { kind: 'ceiling', floorId: 'floor-1' },
]

function entriesFor(surface: SurfaceRef): SurfacePattern[] {
  return Object.values(patternFamilyFor(surface.kind)?.entries ?? {})
}

function renderPicker(surface: SurfaceRef, dispatch: (command: ProjectCommand) => void = vi.fn()) {
  return render(<PatternPicker surface={surface} patternId={undefined} dispatch={dispatch} />)
}

function radioFor(entry: SurfacePattern): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>('radio', { name: entry.name })
}

function swatchesFor(entry: SurfacePattern): HTMLCanvasElement[] {
  return Array.from(radioFor(entry).labels?.[0]?.querySelectorAll('canvas') ?? [])
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('PatternPicker swatches', () => {
  it.each(SURFACES_WITH_PATTERNS)(
    'shows above each $kind choice a swatch of its pattern in the registry colors',
    (surface) => {
      const paints = recordSwatchPaints()

      renderPicker(surface)

      const entries = entriesFor(surface)
      expect(entries).not.toHaveLength(0)
      for (const entry of entries) {
        const swatches = swatchesFor(entry)
        expect(swatches).toHaveLength(1)
        const painted = paints.filter((paint) => paint.canvas === swatches[0]).at(-1)
        const expected = rasterPatternSwatch(entry.motif, entry.colors, SWATCH_SIZE)
        expect(painted?.pixels).toEqual(expected.pixels)
        expect(swatches[0]?.compareDocumentPosition(radioFor(entry))).toBe(
          Node.DOCUMENT_POSITION_FOLLOWING,
        )
      }
    },
  )

  it.each(SURFACES_WITH_PATTERNS)(
    'names each $kind radio button by the pattern name and nothing more',
    (surface) => {
      recordSwatchPaints()

      renderPicker(surface)

      const entries = entriesFor(surface)
      const radios = screen.getAllByRole('radio')
      expect(radios).toHaveLength(entries.length)
      entries.forEach((entry, index) => {
        expect(radios[index]).toHaveAccessibleName(entry.name)
      })
    },
  )

  it('assigns the same pattern from a click on the swatch as from one on the radio button', async () => {
    recordSwatchPaints()
    const user = userEvent.setup()
    const entry = entriesFor(FLOOR_REF).at(-1)!
    const fromRadio = vi.fn<(command: ProjectCommand) => void>()
    const fromSwatch = vi.fn<(command: ProjectCommand) => void>()
    renderPicker(FLOOR_REF, fromRadio)
    await user.click(radioFor(entry))
    cleanup()
    renderPicker(FLOOR_REF, fromSwatch)
    const [swatch] = swatchesFor(entry)
    expect(swatch).toBeInstanceOf(HTMLCanvasElement)

    await user.click(swatch!)

    expect(fromSwatch).toHaveBeenCalledTimes(1)
    expect(fromSwatch.mock.calls[0]?.[0].type).toBe('paint/assign')
    expect(fromSwatch.mock.calls[0]?.[0].params).toEqual(fromRadio.mock.calls[0]?.[0].params)
  })

  it.each(SURFACES_WITHOUT_PATTERNS)('draws no swatch for a $kind surface', (surface) => {
    const { container } = renderPicker(surface)

    expect(container.querySelector('canvas')).not.toBeInTheDocument()
  })
})
