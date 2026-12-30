import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  assignSurfaceTreatment,
  colorFromHex,
  exteriorRegionRef,
  patternFamilyFor,
  type PatternFinish,
  type ProjectCommand,
  type SurfacePattern,
} from '../../core'
import { PatternPicker } from './pattern-picker'
import {
  differingSwatchBytes,
  recordSwatchPaints,
  swatchPixelsIn,
  type SwatchPaint,
} from './pattern-swatch-test-support'

const WALL = exteriorRegionRef('wall-1', 'left')

/** Flemish bond in the roman brick of 1889, in two colors of its own. */
const FLEMISH: PatternFinish = {
  kind: 'pattern',
  patternId: 'brick-flemish-bond',
  scale: 44.5,
  colors: [colorFromHex('#5b3327'), colorFromHex('#1f1d1b')],
  brick: { length: 304.8, width: 101.6, joint: 6.4 },
}

const ENTRIES = Object.values(patternFamilyFor(WALL)!.entries)
const OTHER_BONDS = ENTRIES.filter(
  ({ id, motif }) => motif.kind === 'bond' && id !== FLEMISH.patternId,
)
const NOT_BONDS = ENTRIES.filter(({ motif }) => motif.kind !== 'bond')

function picker(treatment: PatternFinish, dispatch = vi.fn()) {
  return <PatternPicker surface={WALL} treatment={treatment} dispatch={dispatch} />
}

function renderPicker() {
  const dispatch = vi.fn()
  render(picker(FLEMISH, dispatch))
  return dispatch
}

/** How far the swatch of an entry, as painted last, is from a swatch of it in `colors`. */
function bytesOff(paints: SwatchPaint[], entry: SurfacePattern, colors = entry.colors): number {
  const radio = screen.getByRole<HTMLInputElement>('radio', { name: entry.name })
  return differingSwatchBytes(paints, radio, swatchPixelsIn(entry, colors))
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('PatternPicker over a brick bond', () => {
  it('keeps the brick, the course, and both colors when another bond is chosen', async () => {
    const dispatch = renderPicker()

    await userEvent.setup().click(screen.getByRole('radio', { name: 'Common bond' }))

    const expected = assignSurfaceTreatment(WALL, { ...FLEMISH, patternId: 'brick-common-bond' })
    const sent = dispatch.mock.calls[0]?.[0] as ProjectCommand
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(sent.type).toBe(expected.type)
    expect(sent.params).toStrictEqual(expected.params)
  })

  it('dispatches nothing when the bond that it shows is clicked', async () => {
    const dispatch = renderPicker()

    await userEvent.setup().click(screen.getByRole('radio', { name: 'Flemish bond' }))

    expect(dispatch).not.toHaveBeenCalled()
  })
})

describe('PatternPicker swatches over a brick bond in colors of its own', () => {
  it.each(OTHER_BONDS)('shows $name in the two colors that choosing it stores', (entry) => {
    const paints = recordSwatchPaints()

    renderPicker()

    expect(bytesOff(paints, entry, FLEMISH.colors)).toBe(0)
  })

  it.each(NOT_BONDS)('shows $name in its registry colors', (entry) => {
    const paints = recordSwatchPaints()

    renderPicker()

    expect(bytesOff(paints, entry)).toBe(0)
  })

  it('shows every entry in its registry colors when the bond stores no colors', () => {
    const paints = recordSwatchPaints()

    render(picker({ ...FLEMISH, colors: [] }))

    expect(ENTRIES.filter((entry) => bytesOff(paints, entry) !== 0)).toEqual([])
  })

  it('does not paint again while the finish stays the same', () => {
    const paints = recordSwatchPaints()
    const { rerender } = render(picker(FLEMISH))

    rerender(picker(FLEMISH))

    // One swatch for each pattern, and one for "Plain color".
    expect(paints).toHaveLength(ENTRIES.length + 1)
  })
})
