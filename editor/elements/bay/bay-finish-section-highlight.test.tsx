import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { BAY_KIND_ID, exteriorRegionRef, facetWallId } from '../../../core'
import { houseFloor, southBay } from '../../../core/bay/bay-house-test-support'
import { scopeOption } from '../../plan/wall-finish-section-outside-fixtures-test-support'
import {
  CLAD_STORY,
  FRONT,
  GARDEN_WALL_FLOOR,
  LEFT,
  RIGHT,
  SHED,
  STORY,
  drawWalls,
  facetOption,
  finishLabel,
  outsideOf,
  press,
  renderSection,
  renderSelected,
} from './bay-finish-section-test-support'
import { renderBayInspector } from './bay-inspector-test-support'

afterEach(cleanup)

describe('the plan highlight while the Finish section of a bay is open', () => {
  it.each([
    { story: 'a bare', paint: undefined },
    { story: 'a clad', paint: CLAD_STORY },
  ])('is the outdoor face of the shown facet, on $story story', ({ paint }) => {
    const { highlighted } = renderSelected(paint)

    expect(highlighted()).toEqual(outsideOf(RIGHT))
  })

  it('previews the facet under the pointer, and goes back when the pointer leaves', async () => {
    const user = userEvent.setup()
    const { highlighted } = renderSelected(CLAD_STORY)

    await user.hover(facetOption('Front'))
    expect(highlighted()).toEqual(outsideOf(FRONT))

    await user.unhover(screen.getByRole('group', { name: 'Bay facet' }))
    expect(highlighted()).toEqual(outsideOf(RIGHT))
  })

  it('stays on the facet chosen when "This story" is chosen', async () => {
    const user = userEvent.setup()
    const { highlighted, active } = renderSelected(CLAD_STORY)

    act(() => facetOption('Front').focus())
    await user.keyboard('{Enter}')
    expect(highlighted()).toEqual(outsideOf(FRONT))

    await press(scopeOption('This story'))

    expect(active()).toEqual(STORY)
    expect(highlighted()).toEqual(outsideOf(FRONT))
  })

  it('is the side that is active, on a facet with both sides outdoors', () => {
    const { highlighted, clickInThreeD } = renderSelected(CLAD_STORY, GARDEN_WALL_FLOOR)

    clickInThreeD(outsideOf(FRONT))

    expect(highlighted()).toEqual(outsideOf(FRONT))
  })

  it('is the outdoor face of a facet clicked from the room', () => {
    const { highlighted, clickInThreeD } = renderSelected()

    clickInThreeD({ kind: 'wall-face', wallId: facetWallId('bay-1', LEFT), side: 'left' })

    expect(highlighted()).toEqual(outsideOf(LEFT))
  })
})

describe('the plan highlight when the Finish section of a bay goes away', () => {
  it('is cleared when the inspector closes', () => {
    const { highlighted } = renderSelected()
    expect(highlighted()).toEqual(outsideOf(RIGHT))

    cleanup()

    expect(highlighted()).toBeNull()
  })

  it('is cleared when a room is built round the bay', () => {
    const { session, highlighted } = renderSection()
    expect(highlighted()).toEqual(outsideOf(RIGHT))

    drawWalls(session, SHED)

    expect(finishLabel()).toBeNull()
    expect(highlighted()).toBeNull()
  })

  it('moves to the shown facet of another bay that is selected', () => {
    const floor = houseFloor([southBay(), southBay({ id: 'bay-2', hostWallId: 'north' })])
    const { select, surfaceSelection } = renderBayInspector(southBay(), undefined, floor)
    expect(surfaceSelection.getHighlightedSurface()).toEqual(outsideOf(RIGHT))

    select({ kind: BAY_KIND_ID, id: 'bay-2' })

    expect(surfaceSelection.getHighlightedSurface()).toEqual(
      exteriorRegionRef(facetWallId('bay-2', RIGHT), 'right'),
    )
  })
})

const BOTH_OPTIONS = [
  { which: 'the facet that is on', name: 'Front', index: FRONT },
  { which: 'another facet', name: 'Left side', index: LEFT },
]

/** The section of a bay on a garden wall, on a clad story, after a 3D click on the right of Front. */
function renderHeldRightSide() {
  const section = renderSelected(CLAD_STORY, GARDEN_WALL_FLOOR)
  section.clickInThreeD(outsideOf(FRONT))
  return section
}

describe('the side that the Finish section of a bay holds, on facets with both sides outdoors', () => {
  it('stays through "This story", and is the one that "This facet" makes active', async () => {
    const { highlighted, active } = renderHeldRightSide()

    await press(scopeOption('This story'))
    expect(active()).toEqual(STORY)
    expect(highlighted()).toEqual(outsideOf(FRONT))

    await press(scopeOption('This facet'))
    expect(active()).toEqual(outsideOf(FRONT))
  })

  it.each(BOTH_OPTIONS)('is the side previewed under the pointer on $which', async (option) => {
    const { highlighted } = renderHeldRightSide()

    await userEvent.setup().hover(facetOption(option.name))

    expect(highlighted()).toEqual(outsideOf(option.index))
  })

  it.each(BOTH_OPTIONS)('is the side made active by a key press on $which', async (option) => {
    const user = userEvent.setup()
    const { active } = renderHeldRightSide()

    act(() => facetOption(option.name).focus())
    await user.keyboard('{Enter}')

    expect(active()).toEqual(outsideOf(option.index))
  })

  it('stays on a facet chosen while a bare story is active', async () => {
    const user = userEvent.setup()
    const { highlighted, active, clickInThreeD } = renderSelected(undefined, GARDEN_WALL_FLOOR)
    clickInThreeD(outsideOf(FRONT))
    await press(scopeOption('This story'))

    act(() => facetOption('Left side').focus())
    await user.keyboard('{Enter}')

    expect(active()).toEqual(STORY)
    expect(highlighted()).toEqual(outsideOf(LEFT))
  })

  it('gives way to the outdoor side once a room takes it indoors', async () => {
    const { session, highlighted, active } = renderHeldRightSide()
    await press(scopeOption('This story'))

    drawWalls(session, SHED)

    expect(active()).toEqual(STORY)
    expect(highlighted()).toEqual(exteriorRegionRef(facetWallId('bay-1', FRONT), 'left'))
  })
})
