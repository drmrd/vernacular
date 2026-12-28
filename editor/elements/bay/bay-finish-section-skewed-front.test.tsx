import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { setBay } from '../../../core'
import { HOUSE_FLOOR_ID } from '../../../core/bay/bay-house-test-support'
import {
  SHALLOWER_END_CANTED,
  SKEWED_BOX,
  SKEWED_CANTED,
} from '../../../core/bay/bay-two-depths-face-test-support'
import { scopeOption } from '../../plan/wall-finish-section-outside-fixtures-test-support'
import {
  FRONT,
  LEFT,
  RIGHT,
  choose,
  facetNames,
  facetOption,
  outsideOf,
  patterns,
  press,
  pressedFacet,
  renderSection,
} from './bay-finish-section-test-support'
import { enter, resetBayMeasureFace } from './bay-inspector-test-support'

afterEach(cleanup)
afterEach(resetBayMeasureFace)

const SKEWED_BAYS = [SKEWED_BOX, SKEWED_CANTED, SHALLOWER_END_CANTED]
const CLAD_FACETS = patterns(
  [outsideOf(LEFT), 'stucco'],
  [outsideOf(FRONT), 'clapboard'],
  [outsideOf(RIGHT), 'stucco'],
)

/** Clads the front in siding and both sides in stucco, each under "This facet". */
async function cladEachFacet(): Promise<void> {
  await press(scopeOption('This facet'))
  for (const [facet, cladding] of [
    ['Left side', 'Stucco'],
    ['Right side', 'Stucco'],
    ['Front', 'Clapboard siding'],
  ] as const) {
    await press(facetOption(facet))
    await choose(cladding)
  }
}

describe('the Finish section of a bay whose front is not along the wall', () => {
  it.each(SKEWED_BAYS)('clads each facet of $name', async ({ bay }) => {
    const { stored } = renderSection(bay)
    expect(facetNames()).toEqual(['Left side', 'Front', 'Right side'])

    await cladEachFacet()

    expect(stored()).toEqual(CLAD_FACETS)
  })

  it.each(SKEWED_BAYS)('moves to each facet of $name on a click outdoors', async ({ bay }) => {
    const { clickInThreeD } = renderSection(bay)

    const shown = [LEFT, FRONT, RIGHT].map((index) => {
      clickInThreeD(outsideOf(index))
      return pressedFacet()
    })

    expect(shown).toEqual([['Left side'], ['Front'], ['Right side']])
  })

  it('keeps the facet and the cladding while a side depth is typed and undone', async () => {
    const { active, session, stored, undo } = renderSection(SKEWED_CANTED.bay)
    await cladEachFacet()

    await enter('Left side depth', '0.9')
    expect(session.getProject().floors[0]?.bays?.[0]?.endDepth).not.toBe(700)
    expect(pressedFacet()).toEqual(['Front'])
    expect(active()).toEqual(outsideOf(FRONT))
    expect(stored()).toEqual(CLAD_FACETS)

    undo()
    expect(session.getProject().floors[0]?.bays?.[0]).toEqual(SKEWED_CANTED.bay)
    expect(pressedFacet()).toEqual(['Front'])
    expect(stored()).toEqual(CLAD_FACETS)
  })

  it('keeps the facet and the cladding when the two sides take one depth', async () => {
    const { session, stored } = renderSection(SKEWED_BOX.bay)
    await cladEachFacet()

    act(() => void session.dispatch(setBay(HOUSE_FLOOR_ID, 'bay-1', { endDepth: null })))

    expect(session.getProject().floors[0]?.bays?.[0]).not.toHaveProperty('endDepth')
    expect(pressedFacet()).toEqual(['Front'])
    expect(stored()).toEqual(CLAD_FACETS)
  })
})
