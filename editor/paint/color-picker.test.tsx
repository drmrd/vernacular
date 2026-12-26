import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  assignSurfacePaint,
  builtinPalettes,
  colorFromHex,
  patternTreatment,
  readableTextColor,
  solidTreatment,
  tiledImageTreatment,
  type SurfaceRef,
  type SurfaceTreatment,
  type ProjectCommand,
} from '../../core'
import { ColorPicker } from './color-picker'
import { GRASS } from './texture-picker-test-support'

const REF: SurfaceRef = { kind: 'floor', floorId: 'floor-1' }
const RECENT = [colorFromHex('#6e2b2b', 'Oxblood')]
const FIRST_PALETTE = Object.values(builtinPalettes.entries)[0]!
const FIRST_COLOR = FIRST_PALETTE.colors[0]!
// Vitest leaves stylesheets empty, so the ring is read from the file itself.
const pickerStyles = readFileSync(join(import.meta.dirname, 'color-picker.css'), 'utf8')
const CANDIDATES = { light: '#fbf7ef', dark: '#2f2615' }

afterEach(cleanup)

describe('ColorPicker', () => {
  it('shows every palette color with its accessible name', () => {
    render(
      <ColorPicker
        surface={REF}
        finishId="matte"
        treatment={undefined}
        recent={RECENT}
        dispatch={vi.fn()}
      />,
    )
    expect(screen.getByText(FIRST_COLOR.name)).toBeInTheDocument()
  })

  it('dispatches an assignment for the chosen color carrying the current finish', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    render(
      <ColorPicker
        surface={REF}
        finishId="matte"
        treatment={undefined}
        recent={RECENT}
        dispatch={dispatch}
      />,
    )

    await user.click(screen.getByRole('button', { name: FIRST_COLOR.name }))

    const expected = assignSurfacePaint(REF, FIRST_COLOR.color, 'matte')
    const sent = dispatch.mock.calls[0]?.[0] as ProjectCommand
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(sent.type).toBe(expected.type)
    expect(sent.params).toEqual(expected.params)
  })

  it('filters the palette chips by the name search', async () => {
    const user = userEvent.setup()
    render(
      <ColorPicker
        surface={REF}
        finishId="matte"
        treatment={undefined}
        recent={RECENT}
        dispatch={vi.fn()}
      />,
    )

    await user.type(screen.getByLabelText(/search/i), FIRST_COLOR.name)

    expect(screen.getByText(FIRST_COLOR.name)).toBeInTheDocument()
  })

  it('paints each swatch label in the readable-text color for its own fill', () => {
    render(
      <ColorPicker
        surface={REF}
        finishId="matte"
        treatment={undefined}
        recent={RECENT}
        dispatch={vi.fn()}
      />,
    )

    expect(screen.getByRole('button', { name: FIRST_COLOR.name })).toHaveStyle({
      color: readableTextColor(FIRST_COLOR.color.srgbHex, CANDIDATES),
    })
  })

  it('labels the recent colors section only when at least one recent color exists', () => {
    render(
      <ColorPicker
        surface={REF}
        finishId="matte"
        treatment={undefined}
        recent={RECENT}
        dispatch={vi.fn()}
      />,
    )
    expect(screen.getByText('Recent colors')).toBeInTheDocument()

    cleanup()

    render(
      <ColorPicker
        surface={REF}
        finishId="matte"
        treatment={undefined}
        recent={[]}
        dispatch={vi.fn()}
      />,
    )
    expect(screen.queryByText('Recent colors')).toBeNull()
  })
})

describe('ColorPicker chosen color among the recent colors', () => {
  const HARBOR = colorFromHex('#123456', 'Harbor')
  const TOBACCO = colorFromHex('#5a3b1c', 'Tobacco')
  const BOTH = [HARBOR, TOBACCO]

  function renderWith(treatment: SurfaceTreatment | undefined) {
    return (
      <ColorPicker
        surface={REF}
        finishId="matte"
        treatment={treatment}
        recent={BOTH}
        dispatch={vi.fn()}
      />
    )
  }

  function chip(name: string): HTMLElement {
    return screen.getByRole('button', { name })
  }

  // jsdom drops a box-shadow of variables from computed styles, so read the declarations of the
  // rules of the picker's own stylesheet that match the chip.
  function ringOf(element: HTMLElement, sheet: HTMLStyleElement): string {
    const rules = Array.from(sheet.sheet?.cssRules ?? []) as CSSStyleRule[]
    return rules
      .filter((rule) => element.matches(rule.selectorText))
      .map((rule) => rule.style.getPropertyValue('box-shadow'))
      .join('')
  }

  function addPickerStyles(): HTMLStyleElement {
    const sheet = document.createElement('style')
    sheet.textContent = pickerStyles
    document.head.append(sheet)
    return sheet
  }

  it('presses only the recent chip whose color is stored, and moves the press with the color', () => {
    const { rerender } = render(renderWith(solidTreatment(HARBOR, 'matte')))
    expect(chip('Harbor')).toHaveAttribute('aria-pressed', 'true')
    expect(chip('Tobacco')).toHaveAttribute('aria-pressed', 'false')

    rerender(renderWith(solidTreatment(TOBACCO, 'matte')))
    expect(chip('Harbor')).toHaveAttribute('aria-pressed', 'false')
    expect(chip('Tobacco')).toHaveAttribute('aria-pressed', 'true')
  })

  it('presses the recent chip of the tint of an image finish', () => {
    const treatment = tiledImageTreatment(GRASS.reference, { tint: HARBOR })
    render(renderWith(treatment))
    expect(chip('Harbor')).toHaveAttribute('aria-pressed', 'true')
  })

  it('presses the chip of the first color of a pattern, and none for its other colors', () => {
    render(renderWith(patternTreatment('herringbone', 1, [FIRST_COLOR.color, HARBOR])))
    expect(chip(FIRST_COLOR.name)).toHaveAttribute('aria-pressed', 'true')
    expect(chip('Harbor')).toHaveAttribute('aria-pressed', 'false')
  })

  it('presses no recent chip while no color is stored', () => {
    render(renderWith(undefined))
    expect(screen.queryAllByRole('button', { pressed: true })).toHaveLength(0)
  })

  it('draws the ring around the pressed recent chip and around no other', () => {
    const sheet = addPickerStyles()
    try {
      render(renderWith(solidTreatment(HARBOR, 'matte')))
      expect(ringOf(chip('Harbor'), sheet)).toContain('var(--color-indicator)')
      expect(ringOf(chip('Tobacco'), sheet)).toBe('')
    } finally {
      sheet.remove()
    }
  })
})
