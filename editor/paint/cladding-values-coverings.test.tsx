import { describe, expect, it } from 'vitest'
import { act, screen, within } from '@testing-library/react'
import {
  DEFAULT_IMPERIAL_PREFERENCES,
  DEFAULT_METRIC_PREFERENCES,
  assignSurfaceTreatment,
  builtinInteriorWallCoverings,
  getEntry,
  surfaceKey,
  treatmentForPattern,
  type PatternFinish,
  type SurfaceRef,
  type SurfaceTreatment,
  type UnitPreferences,
} from '../../core'
import { textField, typeAndPause } from '../elements/live-inspector-test-support'
import { installFakeClock, typingUser } from '../plan/live-field-test-support'
import { bondOf } from './cladding-values-brick-size-test-support'
import { DISTINCT_COLORS, claddingOf } from './cladding-values-fixtures-test-support'
import { renderCladdingValues } from './cladding-values-test-support'

type NamedColor = (typeof DISTINCT_COLORS)[number]
const [FIRST, STORED_SECOND, NEW_SECOND] = DISTINCT_COLORS as [NamedColor, NamedColor, NamedColor]
const SIDE: SurfaceRef = { kind: 'wall-face', wallId: 'wall-1', side: 'left' }

installFakeClock()

/** The covering as a first pick stores it, in palette colors of its own, at the scale given. */
function coveringOf(patternId: string, scale?: number): PatternFinish {
  const entry = getEntry(builtinInteriorWallCoverings, patternId)!
  const first = treatmentForPattern(entry) as PatternFinish
  const colors = [FIRST.color, STORED_SECOND.color].slice(0, first.colors.length)
  return { ...first, colors, scale: scale ?? first.scale }
}

function renderOnSide(
  treatment: SurfaceTreatment,
  preferences: UnitPreferences = DEFAULT_METRIC_PREFERENCES,
) {
  const paint = { [surfaceKey(SIDE)]: treatment }
  return renderCladdingValues({ paint, surface: SIDE, preferences })
}

function pressedUnits(label: string) {
  const picker = screen.getByRole('group', { name: `${label} unit` })
  return within(picker)
    .getAllByRole('button', { pressed: true })
    .map((button) => button.textContent)
}

async function leaveField(): Promise<void> {
  await typingUser().click(screen.getByRole('button', { name: 'Elsewhere' }))
}

describe.each([
  ['striped-wallpaper', 'Pattern color', 'Search pattern colors'],
  ['diamond-wallpaper', 'Pattern color', 'Search pattern colors'],
  ['subway-tile', 'Grout', 'Search grout colors'],
  ['square-wall-tile', 'Grout', 'Search grout colors'],
])('the second color of %s', (patternId, legend, searchLabel) => {
  const colorGroup = () => within(screen.getByRole('group', { name: legend }))

  it(`is chosen under "${legend}" with the search "${searchLabel}"`, () => {
    renderOnSide(coveringOf(patternId))

    expect(colorGroup().getByLabelText(searchLabel)).toBeInTheDocument()
  })

  it('presses the chip of the stored color and no other', () => {
    renderOnSide(coveringOf(patternId))

    const pressed = colorGroup().getAllByRole('button', { pressed: true })
    expect(pressed.map((chip) => chip.textContent)).toEqual([STORED_SECOND.name])
  })

  it('is assigned by a click, which changes nothing else', async () => {
    const before = coveringOf(patternId)
    const { dispatch, stored } = renderOnSide(before)

    await typingUser().click(colorGroup().getByRole('button', { name: NEW_SECOND.name }))

    const expected = { ...before, colors: [FIRST.color, NEW_SECOND.color] }
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(dispatch.mock.calls[0]?.[0].type).toBe('paint/assign')
    expect(dispatch.mock.calls[0]?.[0].params).toStrictEqual(
      assignSurfaceTreatment(SIDE, expected).params,
    )
    expect(stored()).toStrictEqual(expected)
  })
})

describe.each([
  ['beadboard', 'Bead spacing'],
  ['horizontal-boards', 'Board width'],
])('the values of %s, whose second color follows the first', (patternId, sizeLabel) => {
  it('are its size and no color', () => {
    renderOnSide(coveringOf(patternId))

    expect(screen.getByRole('textbox', { name: sizeLabel })).toBeInTheDocument()
    expect(screen.queryByLabelText(/^Search .* colors$/)).not.toBeInTheDocument()
  })
})

/** A covering with a stored size, and that size in inches. */
const SIZES = [
  { id: 'striped-wallpaper', label: 'Repeat', mm: 120, inches: '4.72' },
  { id: 'diamond-wallpaper', label: 'Repeat', mm: 130, inches: '5.12' },
  { id: 'beadboard', label: 'Bead spacing', mm: 45, inches: '1.77' },
  { id: 'horizontal-boards', label: 'Board width', mm: 170, inches: '6.69' },
  { id: 'subway-tile', label: 'Tile height', mm: 80, inches: '3.15' },
  { id: 'square-wall-tile', label: 'Tile height', mm: 110, inches: '4.33' },
]

describe('the size field of a wall covering', () => {
  it.each(SIZES)('of $id reads "$label" in millimeters', ({ id, label, mm }) => {
    renderOnSide(coveringOf(id, mm))

    expect(textField(label)).toHaveValue(String(mm))
    expect(pressedUnits(label)).toEqual(['mm'])
  })

  it.each(SIZES)('of $id reads "$label" in inches when imperial', ({ id, label, mm, inches }) => {
    renderOnSide(coveringOf(id, mm), DEFAULT_IMPERIAL_PREFERENCES)

    expect(textField(label)).toHaveValue(inches)
    expect(pressedUnits(label)).toEqual(['in'])
  })

  it.each(SIZES)(
    'of $id stores a size typed under "$label" as the scale alone, which one undo takes back',
    async ({ id, label, mm }) => {
      const before = coveringOf(id, mm)
      const { session, stored } = renderOnSide(before)

      await typeAndPause(textField(label), '200')
      await leaveField()

      expect(stored()).toStrictEqual({ ...before, scale: 200 })
      act(() => {
        session.undo()
      })
      expect(stored()).toStrictEqual(before)
      expect(session.canUndo()).toBe(false)
    },
  )

  it.each(SIZES)(
    'of $id keeps the stored size when "$label" refuses the typed one',
    async ({ id, label, mm }) => {
      const before = coveringOf(id, mm)
      const { stored } = renderOnSide(before)

      await typeAndPause(textField(label), '0')
      await leaveField()

      expect(textField(label)).toHaveAttribute('aria-invalid', 'true')
      expect(stored()).toStrictEqual(before)
    },
  )
})

describe('plaster, which has one color and no size', () => {
  it('has no value to set', () => {
    renderOnSide(coveringOf('plaster'))

    expect(screen.getByTestId('cladding-values')).toBeEmptyDOMElement()
  })
})

describe('the names of a cladding beside those of the coverings', () => {
  it('keeps "Exposure" for clapboard, which is wood in laps as horizontal boards are', () => {
    renderOnSide(claddingOf('clapboard'))

    expect(screen.getByRole('textbox', { name: 'Exposure' })).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Board width' })).not.toBeInTheDocument()
  })

  it.each([
    ['coursed stone', claddingOf('coursed-stone')],
    ['a brick bond', bondOf('brick-flemish-bond')],
  ])('keeps "Mortar" and "Course height" for %s', (_, treatment) => {
    renderOnSide(treatment)

    const mortar = within(screen.getByRole('group', { name: 'Mortar' }))
    expect(mortar.getByLabelText('Search mortar colors')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Course height' })).toBeInTheDocument()
  })
})
