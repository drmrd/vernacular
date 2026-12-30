import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { deriveFloorPlanGeometry, outdoorFaces } from '../../../core'
import { houseFloor, houseWalls, southBay } from '../../../core/bay/bay-house-test-support'
import { claddableFacets } from './bay-facet-finish'
import {
  CLAD_STORY,
  FRONT,
  HALF_ROOM,
  LEFT,
  SHED,
  drawWalls,
  facetNames,
  facetOption,
  finishLabel,
  outsideOf,
  press,
  pressedFacet,
  renderSection,
  wholeOutsideOf,
} from './bay-finish-section-test-support'
import { renderBayInspector } from './bay-inspector-test-support'
import {
  scopeOption,
  pressedScope,
} from '../../plan/wall-finish-section-outside-fixtures-test-support'

afterEach(cleanup)

describe('a bay with no outdoor face', () => {
  it.each([
    { what: 'a room is built round it', bay: southBay(), shed: SHED, facetWalls: 3 },
    { what: 'it is set aside', bay: southBay({ width: 9000 }), shed: [], facetWalls: 0 },
  ])('has no Finish section when $what', ({ bay, shed, facetWalls }) => {
    const floor = houseFloor([bay], { walls: [...houseWalls(), ...shed] })
    expect(claddableFacets(bay, outdoorFaces(deriveFloorPlanGeometry(floor)))).toEqual([])

    const { session } = renderBayInspector(bay, undefined, floor)

    const ids = session.getSceneGraph().walls.map((wall) => wall.id)
    expect(ids.filter((id) => id.includes('bay:bay-1:facet:'))).toHaveLength(facetWalls)
    expect(finishLabel()).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Bay facet' })).not.toBeInTheDocument()
  })

  it('hands the chosen facet its whole side when a room is built round the bay', async () => {
    const { session, active } = renderSection()
    await press(scopeOption('This facet'))
    await press(facetOption('Left side'))

    drawWalls(session, SHED)

    expect(finishLabel()).not.toBeInTheDocument()
    expect(active()).toEqual(wholeOutsideOf(LEFT))
  })

  it('takes the chosen facet back from its whole side when that room is undone', async () => {
    const { session, active, undo } = renderSection(southBay(), CLAD_STORY)
    await press(scopeOption('This facet'))
    await press(facetOption('Left side'))
    drawWalls(session, SHED)
    expect(active()).toEqual(wholeOutsideOf(LEFT))

    SHED.forEach(() => undo())

    expect(pressedFacet()).toEqual(['Left side'])
    expect(pressedScope()).toEqual(['This facet'])
    expect(active()).toEqual(outsideOf(LEFT))
  })
})

describe('a facet side that is partly outdoors', () => {
  it('keeps the whole side of a facet that is partly outdoors active, as after a click on it in 3D', () => {
    const { session, active, clickInThreeD } = renderSection(southBay(), CLAD_STORY)
    drawWalls(session, HALF_ROOM)

    clickInThreeD(wholeOutsideOf(FRONT))

    expect(facetNames()).toEqual(['Front', 'Right side'])
    expect(pressedFacet()).toEqual(['Front'])
    expect(active()).toEqual(wholeOutsideOf(FRONT))
  })
})
