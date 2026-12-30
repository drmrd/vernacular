import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  assignSurfaceTreatment,
  colorFromHex,
  exteriorRegionRef,
  patternTreatment,
  rasterPatternSwatch,
  solidTreatment,
  surfaceTint,
  tiledImageTreatment,
  type Color,
  type ProjectCommand,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { PatternPicker } from './pattern-picker'
import { differingSwatchBytes, recordSwatchPaints } from './pattern-swatch-test-support'
import { GRASS } from './texture-picker-test-support'

const FIELD = colorFromHex('#8a3b2e')
const LINE = colorFromHex('#2f5d50')
const SCALE_MM = 150
const FLOOR: SurfaceRef = { kind: 'floor', floorId: 'floor-1' }

const FAMILIES: { family: string; surface: SurfaceRef; patternId: string }[] = [
  { family: 'floor patterns', surface: FLOOR, patternId: 'plank' },
  { family: 'roofing', surface: { kind: 'roof-plane', roofId: 'roof-1' }, patternId: 'slate' },
  { family: 'claddings', surface: exteriorRegionRef('wall-1', 'left'), patternId: 'clapboard' },
]

const SOLID = solidTreatment(FIELD, 'satin')
const IMAGE = tiledImageTreatment(GRASS.reference, { tint: LINE })
const UNKNOWN = patternTreatment('no-such-pattern', SCALE_MM, [FIELD, LINE])

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function picker(
  surface: SurfaceRef,
  treatment: SurfaceTreatment | undefined,
  dispatch: (command: ProjectCommand) => void = vi.fn(),
) {
  return <PatternPicker surface={surface} treatment={treatment} dispatch={dispatch} />
}

function plainColor(): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>('radio', { name: 'Plain color' })
}

async function clickPlainColor(surface: SurfaceRef, treatment: SurfaceTreatment) {
  const dispatch = vi.fn<(command: ProjectCommand) => void>()
  render(picker(surface, treatment, dispatch))
  await userEvent.setup().click(plainColor())
  return dispatch
}

function expectSolidAssigned(
  dispatch: ReturnType<typeof vi.fn<(command: ProjectCommand) => void>>,
  surface: SurfaceRef,
  color: Color,
) {
  expect(dispatch).toHaveBeenCalledTimes(1)
  expect(dispatch.mock.calls[0]?.[0].type).toBe('paint/assign')
  expect(dispatch.mock.calls[0]?.[0].params).toEqual(
    assignSurfaceTreatment(surface, solidTreatment(color, 'matte')).params,
  )
}

function flatSwatch(color: Color): Uint8ClampedArray {
  return rasterPatternSwatch({ kind: 'plain' }, [color], { width: 192, height: 128 }).pixels
}

describe('PatternPicker "Plain color" choice', () => {
  it.each(FAMILIES)('stands first among the $family', ({ surface }) => {
    render(picker(surface, undefined))

    const [first] = screen.getAllByRole('radio')
    expect(first).toHaveAccessibleName('Plain color')
    expect(first).toHaveAttribute('value', 'plain-color')
  })

  it.each(FAMILIES)('is in one radio group with the $family', ({ surface }) => {
    render(picker(surface, undefined))

    const group = plainColor().name
    expect(group).not.toBe('')
    const names = screen.getAllByRole<HTMLInputElement>('radio').map((radio) => radio.name)
    expect(names.length).toBeGreaterThan(1)
    expect(new Set(names)).toEqual(new Set([group]))
  })

  it.each(FAMILIES)('is checked among the $family with no finish', ({ surface }) => {
    render(picker(surface, undefined))

    expect(plainColor()).toBeChecked()
  })

  it.each(FAMILIES)('is checked among the $family for a solid color', ({ surface }) => {
    render(picker(surface, SOLID))

    expect(plainColor()).toBeChecked()
  })

  it.each(FAMILIES)('is not checked over a pattern of the $family', ({ surface, patternId }) => {
    render(picker(surface, patternTreatment(patternId, SCALE_MM, [FIELD, LINE])))

    expect(plainColor()).not.toBeChecked()
  })

  it.each([
    ['an image', IMAGE],
    ['a pattern that the family does not hold', UNKNOWN],
  ])('is not checked over %s', (_, treatment) => {
    render(picker(FLOOR, treatment))

    expect(plainColor()).not.toBeChecked()
  })
})

describe('PatternPicker "Plain color" click', () => {
  it.each(FAMILIES)(
    'leaves a pattern of the $family for its field color, matte',
    async ({ surface, patternId }) => {
      const pattern = patternTreatment(patternId, SCALE_MM, [FIELD, LINE])

      const dispatch = await clickPlainColor(surface, pattern)

      expectSolidAssigned(dispatch, surface, FIELD)
    },
  )

  it('leaves an image for its tint, matte', async () => {
    const dispatch = await clickPlainColor(FLOOR, IMAGE)

    expectSolidAssigned(dispatch, FLOOR, LINE)
  })
})

describe('PatternPicker "Plain color" swatch', () => {
  it.each([
    ['the neutral tint with no finish', undefined, surfaceTint(undefined)],
    ['the color of a solid finish', SOLID, FIELD],
    ['the field color of a pattern', patternTreatment('plank', SCALE_MM, [FIELD, LINE]), FIELD],
    ['the tint of an image', IMAGE, LINE],
  ])('is one flat field in %s', (_, treatment, color) => {
    const paints = recordSwatchPaints()

    render(picker(FLOOR, treatment))

    expect(differingSwatchBytes(paints, plainColor(), flatSwatch(color))).toBe(0)
  })

  it('takes the new color when the finish of the surface changes', () => {
    const paints = recordSwatchPaints()
    const { rerender } = render(picker(FLOOR, SOLID))

    rerender(picker(FLOOR, solidTreatment(LINE, 'matte')))

    expect(differingSwatchBytes(paints, plainColor(), flatSwatch(LINE))).toBe(0)
  })
})
