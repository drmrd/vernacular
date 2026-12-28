import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  builtinRoofingPatterns,
  colorFromHex,
  getEntry,
  motifUnitSize,
  patternFamilyFor,
  patternTreatment,
  solidTreatment,
  type ProjectCommand,
  type SurfacePattern,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { PatternPicker } from './pattern-picker'
import {
  differingSwatchBytes,
  recordSwatchPaints,
  swatchPixelsIn,
  type SwatchPaint,
} from './pattern-swatch-test-support'

const FLOOR_REF: SurfaceRef = { kind: 'floor', floorId: 'floor-1' }
const SURFACES_WITH_PATTERNS: SurfaceRef[] = [
  FLOOR_REF,
  { kind: 'roof-plane', roofId: 'roof-1' },
  { kind: 'roof-deck', roofId: 'roof-1' },
  { kind: 'chimney', chimneyId: 'chimney-1' },
]
const SURFACES_WITHOUT_PATTERNS: SurfaceRef[] = [
  { kind: 'wall-face', wallId: 'wall-1', side: 'left' },
  { kind: 'ceiling', floorId: 'floor-1' },
]
const ROOF_REF: SurfaceRef = { kind: 'roof-plane', roofId: 'roof-1' }
const STORED_COLORS = [colorFromHex('#8a3b2e'), colorFromHex('#2f5d50')]
const LATER_COLORS = [colorFromHex('#d9c27a'), colorFromHex('#3b2f5d')]
const SLATE = getEntry(builtinRoofingPatterns, 'slate')!
const SLATE_SCALE_MM = motifUnitSize(SLATE.motif)
const PLAIN_CHOSEN: { finish: string; treatment: SurfaceTreatment | undefined }[] = [
  { finish: 'no finish', treatment: undefined },
  { finish: 'a solid finish', treatment: solidTreatment(STORED_COLORS[0]!, 'matte') },
]

function entriesFor(surface: SurfaceRef): SurfacePattern[] {
  return Object.values(patternFamilyFor(surface)?.entries ?? {})
}

function renderPicker(surface: SurfaceRef, dispatch: (command: ProjectCommand) => void = vi.fn()) {
  return render(<PatternPicker surface={surface} treatment={undefined} dispatch={dispatch} />)
}

function roofPicker(treatment: SurfaceTreatment | undefined) {
  return <PatternPicker surface={ROOF_REF} treatment={treatment} dispatch={vi.fn()} />
}

function expectRegistryColors(paints: SwatchPaint[], entries: SurfacePattern[]) {
  for (const entry of entries) {
    expect(differingSwatchBytes(paints, radioFor(entry), swatchPixelsIn(entry, entry.colors))).toBe(
      0,
    )
  }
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
      expectRegistryColors(paints, entries)
      for (const entry of entries) {
        const swatches = swatchesFor(entry)
        expect(swatches).toHaveLength(1)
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
      const names = ['Plain color', ...entries.map((entry) => entry.name)]
      expect(radios).toHaveLength(names.length)
      names.forEach((name, index) => {
        expect(radios[index]).toHaveAccessibleName(name)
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

describe('PatternPicker swatches in the colors of the surface', () => {
  it('checks the stored pattern and draws it alone in the stored colors', () => {
    const paints = recordSwatchPaints()

    render(roofPicker(patternTreatment('slate', SLATE_SCALE_MM, STORED_COLORS)))

    expect(radioFor(SLATE)).toBeChecked()
    expect(
      differingSwatchBytes(paints, radioFor(SLATE), swatchPixelsIn(SLATE, STORED_COLORS)),
    ).toBe(0)
    const others = entriesFor(ROOF_REF).filter((entry) => entry.id !== SLATE.id)
    expect(others).not.toHaveLength(0)
    expectRegistryColors(paints, others)
  })

  it('draws the chosen pattern in its registry colors when no colors are stored', () => {
    const paints = recordSwatchPaints()

    render(roofPicker(patternTreatment('slate', SLATE_SCALE_MM, [])))

    expect(radioFor(SLATE)).toBeChecked()
    expectRegistryColors(paints, entriesFor(ROOF_REF))
  })

  it.each(PLAIN_CHOSEN)(
    'checks "Plain color" and keeps the registry colors with $finish',
    ({ treatment }) => {
      const paints = recordSwatchPaints()

      render(roofPicker(treatment))

      expect(screen.getByRole('radio', { checked: true })).toHaveAccessibleName('Plain color')
      expectRegistryColors(paints, entriesFor(ROOF_REF))
    },
  )

  it('checks no choice and keeps the registry colors with a pattern the family does not hold', () => {
    const paints = recordSwatchPaints()

    render(roofPicker(patternTreatment('no-such-pattern', SLATE_SCALE_MM, STORED_COLORS)))

    expect(screen.queryByRole('radio', { checked: true })).not.toBeInTheDocument()
    expectRegistryColors(paints, entriesFor(ROOF_REF))
  })

  it('paints the chosen swatch again when the stored colors change', () => {
    const paints = recordSwatchPaints()
    const { rerender } = render(
      roofPicker(patternTreatment('slate', SLATE_SCALE_MM, STORED_COLORS)),
    )

    rerender(roofPicker(patternTreatment('slate', SLATE_SCALE_MM, LATER_COLORS)))

    expect(differingSwatchBytes(paints, radioFor(SLATE), swatchPixelsIn(SLATE, LATER_COLORS))).toBe(
      0,
    )
  })

  it('does not paint again while the finish stays the same', () => {
    const paints = recordSwatchPaints()
    const treatment = patternTreatment('slate', SLATE_SCALE_MM, STORED_COLORS)
    const { rerender } = render(roofPicker(treatment))

    rerender(roofPicker(treatment))

    // One swatch for each pattern, and one for "Plain color".
    expect(paints).toHaveLength(entriesFor(ROOF_REF).length + 1)
  })
})
