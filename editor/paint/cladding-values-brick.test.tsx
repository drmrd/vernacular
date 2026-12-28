import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { assignSurfaceTreatment, exteriorRegionRef, patternInColor, surfaceKey } from '../../core'
import { FLEMISH, bondOf, inSize } from './cladding-values-brick-size-test-support'
import { DISTINCT_COLORS } from './cladding-values-fixtures-test-support'
import { renderCladdingValues } from './cladding-values-test-support'

const SURFACE = exteriorRegionRef('w', 'left')
const NEW_MORTAR = DISTINCT_COLORS[2]!
const NEW_BRICK = DISTINCT_COLORS[3]!

const BONDS = [
  'brick-running-bond',
  'brick-one-third-running-bond',
  'brick-common-bond',
  'brick-english-bond',
  'brick-flemish-bond',
  'brick-stack-bond',
]

afterEach(cleanup)

const mortar = () => within(screen.getByRole('group', { name: 'Mortar' }))

describe('CladdingValues for a brick bond', () => {
  it.each(BONDS)('offers a mortar color and no siding spacing for %s', (patternId) => {
    renderCladdingValues({
      paint: { [surfaceKey(SURFACE)]: bondOf(patternId) },
      surface: SURFACE,
    })

    expect(mortar().getByLabelText('Search mortar colors')).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Exposure' })).not.toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Board spacing' })).not.toBeInTheDocument()
  })

  it('stores a picked mortar color and keeps the bond, the brick, and its color', async () => {
    const bond = inSize(FLEMISH, 'roman-1889')
    const { dispatch, stored } = renderCladdingValues({
      paint: { [surfaceKey(SURFACE)]: bond },
      surface: SURFACE,
    })

    await userEvent.setup().click(mortar().getByRole('button', { name: NEW_MORTAR.name }))

    const expected = { ...bond, colors: [bond.colors[0]!, NEW_MORTAR.color] }
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(dispatch.mock.calls[0]?.[0].type).toBe('paint/assign')
    expect(dispatch.mock.calls[0]?.[0].params).toStrictEqual(
      assignSurfaceTreatment(SURFACE, expected).params,
    )
    expect(stored()).toStrictEqual(expected)
  })
})

describe('a brick bond in another brick color', () => {
  it('keeps its bond, its size, and its mortar', () => {
    const bond = inSize(FLEMISH, 'us-face-1900')

    expect(patternInColor(bond, NEW_BRICK.color)).toStrictEqual({
      ...bond,
      colors: [NEW_BRICK.color, bond.colors[1]!],
    })
  })
})
