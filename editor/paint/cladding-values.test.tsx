import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  assignSurfaceTreatment,
  colorFromHex,
  patternTreatment,
  solidTreatment,
  surfaceKey,
  surfaceTint,
  tiledImageTreatment,
  type Color,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { DISTINCT_COLORS, LEFT, claddingOf } from './cladding-values-fixtures-test-support'
import { renderCladdingValues } from './cladding-values-test-support'
import { GRASS } from './texture-picker-test-support'

type NamedColor = (typeof DISTINCT_COLORS)[number]
const [STORED_MORTAR, NEW_MORTAR, STONE, THIRD] = DISTINCT_COLORS as [
  NamedColor,
  NamedColor,
  NamedColor,
  NamedColor,
]
const COURSE_MM = 420
const COURSED_STONE = claddingOf('coursed-stone', COURSE_MM, [STONE.color, STORED_MORTAR.color])
const FLOOR: SurfaceRef = { kind: 'floor', floorId: 'floor-1' }

afterEach(cleanup)

function renderStone(recent: Color[] = []) {
  return renderCladdingValues({ paint: { [surfaceKey(LEFT)]: COURSED_STONE }, recent })
}

function mortar() {
  return within(screen.getByRole('group', { name: 'Mortar' }))
}

describe('CladdingValues Mortar control', () => {
  it('presses the chip of the stored mortar color and no other', () => {
    renderStone()

    const pressed = mortar().getAllByRole('button', { pressed: true })
    expect(pressed.map((chip) => chip.textContent)).toEqual([STORED_MORTAR.name])
  })

  it('stores a picked color as the mortar and changes nothing else', async () => {
    const { dispatch } = renderStone()

    await userEvent.setup().click(mortar().getByRole('button', { name: NEW_MORTAR.name }))

    const expected = patternTreatment('coursed-stone', COURSE_MM, [STONE.color, NEW_MORTAR.color])
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(dispatch.mock.calls[0]?.[0].type).toBe('paint/assign')
    expect(dispatch.mock.calls[0]?.[0].params).toEqual(
      assignSurfaceTreatment(LEFT, expected).params,
    )
  })

  it('keeps a third stored color when the mortar changes', async () => {
    const colors = [STONE.color, STORED_MORTAR.color, THIRD.color]
    const three = claddingOf('coursed-stone', COURSE_MM, colors)
    const { stored } = renderCladdingValues({ paint: { [surfaceKey(LEFT)]: three } })

    await userEvent.setup().click(mortar().getByRole('button', { name: NEW_MORTAR.name }))

    const kept = [STONE.color, NEW_MORTAR.color, THIRD.color]
    expect(stored()).toStrictEqual(claddingOf('coursed-stone', COURSE_MM, kept))
  })

  it('stores a mortar picked for a pattern with no colors as its second color', async () => {
    const bare = claddingOf('coursed-stone', COURSE_MM, [])
    const { stored } = renderCladdingValues({ paint: { [surfaceKey(LEFT)]: bare } })

    await userEvent.setup().click(mortar().getByRole('button', { name: NEW_MORTAR.name }))

    const colored = [surfaceTint(bare), NEW_MORTAR.color]
    expect(stored()).toStrictEqual(claddingOf('coursed-stone', COURSE_MM, colored))
  })

  it('offers the recent colors as mortar', () => {
    renderStone([colorFromHex('#a1b200', 'Yesterday lime')])

    expect(mortar().getByRole('button', { name: 'Yesterday lime' })).toBeInTheDocument()
  })

  it('narrows the mortar chips by a search of the mortar colors', async () => {
    renderStone()

    await userEvent.setup().type(mortar().getByLabelText('Search mortar colors'), 'qzxqzx')

    expect(mortar().queryByRole('button', { name: STORED_MORTAR.name })).not.toBeInTheDocument()
  })

  it.each([
    ['clapboard', 'Exposure'],
    ['shingle-siding', 'Exposure'],
    ['board-and-batten', 'Board spacing'],
  ])('is absent for %s, which keeps its size field', (patternId, label) => {
    renderCladdingValues({ paint: { [surfaceKey(LEFT)]: claddingOf(patternId) } })

    expect(screen.queryByRole('group', { name: 'Mortar' })).not.toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: label })).toBeInTheDocument()
  })
})

const IMAGE = tiledImageTreatment(GRASS.reference, { tint: STONE.color })
const PLANKS = patternTreatment('plank', 150, [STONE.color, STORED_MORTAR.color])
const UNKNOWN = patternTreatment('no-such-pattern', 150, [STONE.color, STORED_MORTAR.color])

describe('CladdingValues with no value to set', () => {
  it.each<[string, SurfaceRef, SurfaceTreatment | undefined]>([
    ['stucco', LEFT, claddingOf('stucco')],
    ['a solid color', LEFT, solidTreatment(STONE.color, 'matte')],
    ['an image', LEFT, IMAGE],
    ['no finish', LEFT, undefined],
    ['a floor pattern', FLOOR, PLANKS],
    ['a pattern that no registry holds', LEFT, UNKNOWN],
  ])('renders nothing for %s', (_, surface, treatment) => {
    const paint: Record<string, SurfaceTreatment> =
      treatment === undefined ? {} : { [surfaceKey(surface)]: treatment }

    renderCladdingValues({ paint, surface })

    expect(screen.getByTestId('cladding-values')).toBeEmptyDOMElement()
  })
})
