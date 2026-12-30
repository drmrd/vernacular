import { useLayoutEffect, type ReactNode } from 'react'
import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, cleanup } from '@testing-library/react'
import { colorFromHex, rasterPatternSwatch, type Color, type PatternMotif } from '../../core'
import { PatternSwatch } from './pattern-swatch'
import { recordSwatchPaints } from './pattern-swatch-test-support'

const SIZE = { width: 192, height: 128 }

const BOARDS: PatternMotif = {
  kind: 'courses',
  unitWidth: 900,
  courseHeight: 80,
  stagger: 0.5,
  jointWidth: 8,
}
const SEAMS: PatternMotif = { kind: 'seams', seamSpacing: 160, seamWidth: 10 }

const BROWN: readonly Color[] = [colorFromHex('#b98a4e'), colorFromHex('#6e4c2a')]
const GRAY: readonly Color[] = [colorFromHex('#8899aa'), colorFromHex('#223344')]

function pixelsOf(motif: PatternMotif, colors: readonly Color[]): Uint8ClampedArray {
  return rasterPatternSwatch(motif, colors, SIZE).pixels
}

function AfterLayout({ onLayout, children }: { onLayout: () => void; children: ReactNode }) {
  useLayoutEffect(onLayout)
  return children
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('PatternSwatch', () => {
  it('paints the pattern once, on a canvas 192 wide and 128 high', () => {
    const paints = recordSwatchPaints()

    const { container } = render(<PatternSwatch motif={BOARDS} colors={BROWN} />)

    const canvas = container.querySelector('canvas')
    expect(canvas).toHaveClass('pattern-swatch')
    expect(canvas).toHaveAttribute('width', String(SIZE.width))
    expect(canvas).toHaveAttribute('height', String(SIZE.height))
    expect(paints).toHaveLength(1)
    expect(paints[0]?.canvas).toBe(canvas)
    expect(paints[0]?.pixels).toEqual(pixelsOf(BOARDS, BROWN))
  })

  it('has painted before the first frame can show', () => {
    const paints = recordSwatchPaints()
    let paintsAtLayout = 0

    render(
      <AfterLayout
        onLayout={() => {
          paintsAtLayout = paints.length
        }}
      >
        <PatternSwatch motif={BOARDS} colors={BROWN} />
      </AfterLayout>,
    )

    expect(paintsAtLayout).toBe(1)
  })

  it('paints again in new colors', () => {
    const paints = recordSwatchPaints()
    const { rerender } = render(<PatternSwatch motif={BOARDS} colors={BROWN} />)

    rerender(<PatternSwatch motif={BOARDS} colors={GRAY} />)

    expect(paints).toHaveLength(2)
    expect(paints[1]?.pixels).toEqual(pixelsOf(BOARDS, GRAY))
  })

  it('paints again for a new motif', () => {
    const paints = recordSwatchPaints()
    const { rerender } = render(<PatternSwatch motif={BOARDS} colors={BROWN} />)

    rerender(<PatternSwatch motif={SEAMS} colors={BROWN} />)

    expect(paints).toHaveLength(2)
    expect(paints[1]?.pixels).toEqual(pixelsOf(SEAMS, BROWN))
  })

  it('does not paint again while the motif and the colors stay the same', () => {
    const paints = recordSwatchPaints()
    const { rerender } = render(<PatternSwatch motif={BOARDS} colors={BROWN} />)

    rerender(<PatternSwatch motif={BOARDS} colors={BROWN} />)

    expect(paints).toHaveLength(1)
  })

  it('renders its canvas where the browser gives no 2D context', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)

    const { container } = render(<PatternSwatch motif={BOARDS} colors={BROWN} />)

    expect(container.querySelector('canvas')).toBeInTheDocument()
  })

  it('keeps its canvas out of the accessibility tree', () => {
    recordSwatchPaints()

    const { container } = render(<PatternSwatch motif={BOARDS} colors={BROWN} />)

    expect(container.querySelector('canvas')).toHaveAttribute('aria-hidden', 'true')
  })
})
