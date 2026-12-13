import { describe, it, expect } from 'vitest'
import { resolvePlanPalette, DEFAULT_PLAN_PALETTE } from './plan-palette'

describe('resolvePlanPalette', () => {
  it('maps each canvas token to its palette field', () => {
    const vars = new Map<string, string>([
      ['--color-canvas-grid', '#aaa111'],
      ['--color-canvas-wall', '#bbb222'],
      ['--color-canvas-room-fill', '#ccc333'],
      ['--color-canvas-poche', '#444999'],
      ['--color-canvas-ruler-band', '#ddd444'],
      ['--color-canvas-ruler-tick', '#eee555'],
      ['--color-canvas-ruler-text', '#fff666'],
      ['--color-canvas-selection', '#999777'],
      ['--color-canvas-hover', '#888aaa'],
      ['--color-canvas-preview', '#777bbb'],
      ['--color-canvas-selection-fill', '#666ccc'],
      ['--color-canvas-marquee-fill', 'rgba(1, 2, 3, 0.1)'],
      ['--color-canvas-ghost', 'rgba(4, 5, 6, 0.5)'],
      ['--color-canvas-label', '#555eee'],
      ['--color-canvas-light-line', '#123abc'],
      ['--color-canvas-surface-fill', '#789def'],
    ])

    const palette = resolvePlanPalette((name) => vars.get(name) ?? '')

    expect(palette).toEqual({
      grid: '#aaa111',
      wall: '#bbb222',
      roomFill: '#ccc333',
      poche: '#444999',
      rulerBand: '#ddd444',
      rulerTick: '#eee555',
      rulerText: '#fff666',
      selection: '#999777',
      hover: '#888aaa',
      preview: '#777bbb',
      selectionFill: '#666ccc',
      marqueeFill: 'rgba(1, 2, 3, 0.1)',
      ghost: 'rgba(4, 5, 6, 0.5)',
      label: '#555eee',
      lightLine: '#123abc',
      surfaceFill: '#789def',
    })
  })

  it('falls back to the default palette when a variable reads empty', () => {
    expect(resolvePlanPalette(() => '')).toEqual(DEFAULT_PLAN_PALETTE)
  })

  it('falls back to the light theme light line when its token reads empty', () => {
    const palette = resolvePlanPalette((name) =>
      name === '--color-canvas-light-line' ? '' : '#010203',
    )

    expect(DEFAULT_PLAN_PALETTE.lightLine).toMatch(/^#[0-9a-f]{6}$/i)
    expect(palette.lightLine).toBe(DEFAULT_PLAN_PALETTE.lightLine)
    expect(palette.wall).toBe('#010203')
  })

  it('falls back to a light warm surface fill when its token reads empty', () => {
    const palette = resolvePlanPalette((name) =>
      name === '--color-canvas-surface-fill' ? '' : '#010203',
    )

    expect(DEFAULT_PLAN_PALETTE.surfaceFill).toBe('#efe7d6')
    expect(palette.surfaceFill).toBe('#efe7d6')
    expect(palette.wall).toBe('#010203')
  })
})
