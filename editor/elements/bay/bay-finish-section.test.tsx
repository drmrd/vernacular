import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import {
  BAY_KIND_ID,
  MAX_BOW_SEGMENTS,
  addWall,
  deriveFloorPlanGeometry,
  exteriorRegionRef,
  facetWallId,
  outdoorFaces,
  setBay,
  storyExteriorRef,
  type SurfaceRef,
} from '../../../core'
import {
  HOUSE_FLOOR_ID,
  houseFloor,
  houseWall,
  houseWalls,
  southBay,
} from '../../../core/bay/bay-house-test-support'
import { sampleBowBay } from '../../../core/bay/bay-test-support'
import { claddingOf, paintOf } from '../../paint/cladding-values-fixtures-test-support'
import { expectInOrder } from '../../plan/document-order-test-support'
import {
  pressedScope,
  scopeNames,
  scopeOption,
} from '../../plan/wall-finish-section-outside-fixtures-test-support'
import { claddableFacets } from './bay-facet-finish'
import {
  choose,
  facetNames,
  facetOption,
  finishLabel,
  patterns,
  press,
  pressedFacet,
  renderSection,
  renderSelected,
} from './bay-finish-section-test-support'
import { renderBayInspector } from './bay-inspector-test-support'

afterEach(cleanup)

/** The indexes of the three facets of the sample bay, which count from the start of its wall. */
const RIGHT = 0
const FRONT = 1
const LEFT = 2

const outsideOf = (index: number) => exteriorRegionRef(facetWallId('bay-1', index), 'right')
const roomSideOf = (index: number): SurfaceRef => ({
  kind: 'wall-face',
  wallId: facetWallId('bay-1', index),
  side: 'left',
})
const STORY = storyExteriorRef(HOUSE_FLOOR_ID)
const CLAD_STORY = paintOf([STORY, claddingOf('clapboard')])
const LINE = 'This facet shows the cladding of its story.'
const USE_STORY = "Use the story's cladding"

describe('the Finish section of a bay', () => {
  it('offers the outdoor facets from the left, then what a choice applies to', () => {
    renderSelected()

    expect(finishLabel()).toBeInTheDocument()
    expect(facetNames()).toEqual(['Left side', 'Front', 'Right side'])
    expect(scopeNames()).toEqual(['This story', 'This facet'])
    expectInOrder([
      finishLabel()!,
      screen.getByRole('group', { name: 'Bay facet' }),
      screen.getByRole('group', { name: 'Applies to' }),
    ])
  })

  it('lets the keyboard reach and press every option', async () => {
    const user = userEvent.setup()
    renderSelected(CLAD_STORY)
    // Each option is looked up by its name when its turn comes, as a user finds it, and is not held
    // from before the presses: "This facet" stands for another facet after each one.
    const options = [
      ...['Left side', 'Front', 'Right side'].map((name) => () => facetOption(name)),
      ...['This story', 'This facet'].map((name) => () => scopeOption(name)),
    ]
    options[0]!().focus()
    await user.tab()
    await user.tab({ shift: true })

    for (const [place, option] of options.entries()) {
      if (place > 0) await user.tab()
      expect(option()).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(option()).toHaveAttribute('aria-pressed', 'true')
      expect(option()).toHaveFocus()
    }
  })
})

describe('cladding a bay on a bare story', () => {
  it.each([
    { surface: 'the one that selecting the bay gives', render: () => renderSelected() },
    { surface: 'none', render: () => renderSection() },
  ])('sends two choices in a row to the story, with $surface active', async ({ render }) => {
    const { stored } = render()
    expect(pressedScope()).toEqual(['This story'])

    await choose('Stucco')
    await choose('Clapboard siding')

    expect(stored()).toEqual(patterns([STORY, 'clapboard']))
  })

  it('stays on "This story" while another facet is chosen', async () => {
    const { stored } = renderSelected()

    await press(facetOption('Front'))

    expect(pressedFacet()).toEqual(['Front'])
    expect(pressedScope()).toEqual(['This story'])
    await choose('Stucco')
    expect(stored()).toEqual(patterns([STORY, 'stucco']))
  })

  it('clads one facet at a time under "This facet"', async () => {
    const { stored } = renderSelected()
    expect(pressedFacet()).toEqual(['Right side'])

    await press(scopeOption('This facet'))
    await press(facetOption('Front'))
    await choose('Clapboard siding')

    expect(stored()).toEqual(patterns([outsideOf(FRONT), 'clapboard']))

    await press(facetOption('Left side'))
    expect(pressedScope()).toEqual(['This facet'])
    await choose('Stucco')

    expect(stored()).toEqual(patterns([outsideOf(FRONT), 'clapboard'], [outsideOf(LEFT), 'stucco']))
  })
})

describe('cladding a facet on a clad story', () => {
  it("starts on the facet, with the story's cladding and a line that says so", () => {
    renderSelected(CLAD_STORY)

    expect(pressedScope()).toEqual(['This facet'])
    expect(pressedFacet()).toEqual(['Right side'])
    expect(screen.getByRole('radio', { name: 'Clapboard siding' })).toBeChecked()
    const line = screen.getByText(LINE)
    expect(line.closest('[aria-hidden="true"]')).toBeNull()
    expectInOrder([screen.getByRole('group', { name: 'Applies to' }), line])
  })

  it('stores one entry for a choice and gives it up again, each as one undo step', async () => {
    const { session, stored, undo } = renderSelected(CLAD_STORY)
    const clad = patterns([STORY, 'clapboard'], [outsideOf(RIGHT), 'stucco'])

    await choose('Stucco')
    expect(stored()).toEqual(clad)
    await press(screen.getByRole('button', { name: USE_STORY }))
    expect(stored()).toEqual(patterns([STORY, 'clapboard']))

    undo()
    expect(stored()).toEqual(clad)
    undo()
    expect(stored()).toEqual(patterns([STORY, 'clapboard']))
    expect(session.canUndo()).toBe(false)
  })
})

describe('a facet pressed while "This story" is on and the story counts as clad', () => {
  it.each([
    { cladding: 'of the story', surface: STORY },
    { cladding: "a facet's own", surface: outsideOf(LEFT) },
  ])('is clad alone, when the cladding there is $cladding', async ({ surface }) => {
    const { stored } = renderSelected(paintOf([surface, claddingOf('clapboard')]))
    await press(scopeOption('This story'))
    expect(pressedScope()).toEqual(['This story'])

    await press(facetOption('Front'))

    expect(pressedScope()).toEqual(['This facet'])
    expect(pressedFacet()).toEqual(['Front'])
    await choose('Stucco')
    expect(stored()).toEqual(patterns([surface, 'clapboard'], [outsideOf(FRONT), 'stucco']))
  })
})

describe('the Finish section of a bay after a click in 3D', () => {
  it('moves to the facet clicked outdoors, and keeps it under "This story"', async () => {
    const { active, clickInThreeD } = renderSelected(CLAD_STORY)

    clickInThreeD(outsideOf(LEFT))
    expect(pressedFacet()).toEqual(['Left side'])
    expect(pressedScope()).toEqual(['This facet'])

    await press(scopeOption('This story'))
    expect(active()).toEqual(STORY)
    expect(pressedFacet()).toEqual(['Left side'])
  })

  it.each([
    { story: 'a bare', paint: undefined },
    { story: 'a clad', paint: CLAD_STORY },
  ])('shows the facet clicked from the room, on $story story', ({ paint }) => {
    const { active, clickInThreeD } = renderSelected(paint)

    clickInThreeD(roomSideOf(LEFT))

    expect(pressedFacet()).toEqual(['Left side'])
    expect(pressedScope()).toEqual(['This facet'])
    expect(active()).toEqual(roomSideOf(LEFT))
  })

  it('clads the outside of a facet clicked from the room, twice in the same place', async () => {
    const { stored, clickInThreeD } = renderSelected()
    clickInThreeD(roomSideOf(LEFT))

    await choose('Stucco')
    await choose('Clapboard siding')

    expect(stored()).toEqual(patterns([outsideOf(LEFT), 'clapboard']))
  })

  it('keeps the facet clicked from the room when "This story" is chosen next', async () => {
    const { clickInThreeD } = renderSelected()
    await press(facetOption('Left side'))

    clickInThreeD(roomSideOf(RIGHT))
    await press(scopeOption('This story'))

    expect(pressedScope()).toEqual(['This story'])
    expect(pressedFacet()).toEqual(['Right side'])
  })
})

const NINE_FACET_BOW = sampleBowBay({ side: 'negative', segments: MAX_BOW_SEGMENTS })
/** A room built against the south wall, round the left side of the sample bay alone. */
const NEIGHBOR_ROOM = [
  houseWall('next-west', { x: 4600, y: -600 }, { x: 4600, y: -1200 }),
  houseWall('next-south', { x: 4600, y: -1200 }, { x: 6000, y: -1200 }),
  houseWall('next-east', { x: 6000, y: -1200 }, { x: 6000, y: 0 }),
]

describe('the facets that the Finish section of a bay offers', () => {
  it('are all nine of the widest bow, in a group that wraps', () => {
    renderSection(NINE_FACET_BOW)

    const numbers = Array.from({ length: MAX_BOW_SEGMENTS }, (_, place) => place + 1)
    expect(facetNames()).toEqual(numbers.map((number) => `Facet ${number}`))
    expect(screen.getByRole('group', { name: 'Bay facet' })).toHaveClass('ds-segmented--wrap')
  })

  it('include the one shown after a bow loses the facet that was chosen', async () => {
    const { session, stored, active } = renderSection(NINE_FACET_BOW)
    await press(scopeOption('This facet'))
    await press(facetOption('Facet 1'))

    act(() => void session.dispatch(setBay(HOUSE_FLOOR_ID, 'bay-1', { segments: 5 })))

    expect(pressedFacet()).toEqual(['Facet 5'])
    expect(active()).toEqual(outsideOf(0))
    await choose('Stucco')
    expect(stored()).toEqual(patterns([outsideOf(0), 'stucco']))
  })

  it('include the one shown after a neighbor room closes in the facet that was chosen', async () => {
    const { session, stored, active } = renderSection()
    await press(scopeOption('This facet'))
    await press(facetOption('Left side'))
    expect(active()).toEqual(outsideOf(LEFT))

    act(() => {
      for (const { start, end } of NEIGHBOR_ROOM) {
        session.dispatch(addWall(HOUSE_FLOOR_ID, start, end))
      }
    })

    expect(facetNames()).toEqual(['Front', 'Right side'])
    expect(pressedFacet()).toEqual(['Right side'])
    expect(active()).toEqual(outsideOf(RIGHT))
    await choose('Stucco')
    expect(stored()).toEqual(patterns([outsideOf(RIGHT), 'stucco']))
  })

  it('include the one shown after a canted bay becomes a box bay', async () => {
    const { stored } = renderSection()
    await press(scopeOption('This facet'))
    await press(facetOption('Left side'))

    await userEvent.setup().selectOptions(screen.getByLabelText('Type'), 'Box bay')

    expect(pressedFacet()).toEqual(['Left side'])
    await choose('Stucco')
    expect(stored()).toEqual(patterns([outsideOf(LEFT), 'stucco']))
  })
})

describe('the facet chosen on one bay', () => {
  it('is not carried to another bay that is selected', async () => {
    const floor = houseFloor([southBay(), southBay({ id: 'bay-2', hostWallId: 'north' })])
    const { select } = renderBayInspector(southBay(), undefined, floor)
    await press(scopeOption('This story'))
    await press(facetOption('Left side'))
    expect(pressedFacet()).toEqual(['Left side'])

    select({ kind: BAY_KIND_ID, id: 'bay-2' })

    expect(pressedScope()).toEqual(['This story'])
    expect(pressedFacet()).toEqual(['Right side'])
  })

  it('stays active when another bay is selected', async () => {
    const floor = houseFloor([southBay(), southBay({ id: 'bay-2', hostWallId: 'north' })])
    const { select, surfaceSelection } = renderBayInspector(southBay(), undefined, floor)
    await press(scopeOption('This facet'))
    await press(facetOption('Left side'))

    select({ kind: BAY_KIND_ID, id: 'bay-2' })

    expect(surfaceSelection.getActiveSurface()).toEqual(outsideOf(LEFT))
  })
})

/** A room built against the south wall, round the whole sample bay. */
const SHED = [
  houseWall('shed-west', { x: 2000, y: 0 }, { x: 2000, y: -2000 }),
  houseWall('shed-south', { x: 2000, y: -2000 }, { x: 6000, y: -2000 }),
  houseWall('shed-east', { x: 6000, y: -2000 }, { x: 6000, y: 0 }),
]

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

    act(() => {
      for (const { start, end } of SHED) {
        session.dispatch(addWall(HOUSE_FLOOR_ID, start, end))
      }
    })

    expect(finishLabel()).not.toBeInTheDocument()
    const wallId = facetWallId('bay-1', LEFT)
    expect(active()).toEqual({ kind: 'wall-face', wallId, side: 'right' })
  })
})
