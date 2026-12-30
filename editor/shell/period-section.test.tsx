import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import {
  createEmptyProject,
  createFloor,
  createPorch,
  createRoof,
  createWall,
  type Floor,
  type PeriodId,
  type Wall,
} from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { floorHeights } from './floor-heights-test-support'
import { renderInspectorOn } from './inspector-test-support'

afterEach(cleanup)

const HINT = 'Sets how new roofs and porches start. The ones already drawn stay as they are.'
const WALL = createWall({ x: 0, y: 0 }, { x: 1000, y: 0 }, { id: 'w1' })
const CORNERS = [
  { x: 0, y: 0 },
  { x: 4000, y: 0 },
  { x: 4000, y: 3000 },
]

interface HouseSpec {
  period?: PeriodId
  groundPeriod?: PeriodId
  walls?: Wall[]
  /** What is already drawn on the ground floor. */
  drawn?: Pick<Floor, 'porches' | 'roofs'>
}

/** A project with a ground floor `g`, which starts active, under an upper floor `u`. */
function house({ period = 'victorian', groundPeriod, walls = [], drawn = {} }: HouseSpec = {}) {
  const project = createEmptyProject({
    name: 'Invented house',
    units: 'metric',
    period,
    appVersion: '0.0.0',
  })
  const ground = Object.assign(createFloor('Ground', { id: 'g', walls }), structuredClone(drawn))
  if (groundPeriod !== undefined) ground.periodOverride = groundPeriod
  project.floors = [ground, createFloor('Upper', { id: 'u', elevation: 2700 })]
  return project
}

const buildingPeriod = () => screen.getByRole('group', { name: 'Building period' })
const queryBuildingPeriod = () => screen.queryByRole('group', { name: 'Building period' })
const projectSelect = () =>
  within(buildingPeriod()).getByRole('combobox', { name: 'Project period' })
const floorSelect = () => within(buildingPeriod()).getByRole('combobox', { name: 'Floor period' })

function selectedText(select: HTMLElement): string | null {
  return within(select).getByRole('option', { selected: true }).textContent
}

async function choose(select: HTMLElement, name: string): Promise<void> {
  const option = within(select).getByRole('option', { name })
  await userEvent.setup().selectOptions(select, option)
}

function renderHouse(spec: HouseSpec = {}) {
  const project = house(spec)
  const before = structuredClone(project)
  const rendered = renderInspectorOn(project)
  const floor = (id: string) =>
    rendered.session.getProject().floors.find((candidate) => candidate.id === id)
  const undo = () => act(() => rendered.session.undo())
  return { ...rendered, before, floor, undo }
}

describe('Inspector building period with nothing selected', () => {
  it.each([
    { plan: 'an empty plan', walls: [], hint: 'Draw your first wall to get started' },
    { plan: 'a plan with a wall', walls: [WALL], hint: 'Nothing selected yet' },
  ])('stands between the floor heights and the hint of $plan', ({ walls, hint }) => {
    renderHouse({ walls })

    const group = buildingPeriod()
    expect(within(group).getByText('Building period')).toHaveClass('ds-section-label')
    expect(floorHeights().compareDocumentPosition(group)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(group.compareDocumentPosition(screen.getByText(hint))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
  })

  it('is gone while an element is selected, and comes back', () => {
    const { selection } = renderHouse({ walls: [WALL] })
    expect(buildingPeriod()).toBeInTheDocument()

    act(() => selection.setSelection([elementRefOf('wall:w1')]))
    expect(queryBuildingPeriod()).toBeNull()

    act(() => selection.setSelection([]))
    expect(buildingPeriod()).toBeInTheDocument()
  })

  it('offers the project period alone in a project with no floors', () => {
    const project = house()
    project.floors = []

    renderInspectorOn(project)

    expect(projectSelect()).toHaveValue('victorian')
    expect(screen.queryByRole('combobox', { name: 'Floor period' })).toBeNull()
  })
})

describe('Inspector project period', () => {
  it('shows the stored period and says what a choice changes', () => {
    renderHouse()

    expect(projectSelect()).toHaveValue('victorian')
    expect(projectSelect()).toHaveAccessibleDescription(HINT)
    expect(selectedText(floorSelect())).toBe('Inherit (Victorian)')
  })

  it('sets the period of the project alone, as one undo step', async () => {
    const { session, floor, undo } = renderHouse()

    await choose(projectSelect(), 'Interwar, c. 1918-1945')

    expect(session.getProject().meta.period).toBe('interwar')
    expect(floor('g')).not.toHaveProperty('periodOverride')
    expect(floor('u')).not.toHaveProperty('periodOverride')
    expect(projectSelect()).toHaveValue('interwar')
    expect(selectedText(floorSelect())).toBe('Inherit (Interwar)')

    undo()

    expect(session.getProject().meta.period).toBe('victorian')
    expect(projectSelect()).toHaveValue('victorian')
    expect(selectedText(floorSelect())).toBe('Inherit (Victorian)')
    expect(session.canUndo()).toBe(false)
  })
})

describe('Inspector floor period', () => {
  it('sets the period of the active floor alone, as one undo step', async () => {
    const { session, floor, undo } = renderHouse()

    await choose(floorSelect(), 'Edwardian, c. 1901-1918')

    expect(floor('g')?.periodOverride).toBe('edwardian')
    expect(floor('u')).not.toHaveProperty('periodOverride')
    expect(session.getProject().meta.period).toBe('victorian')
    expect(floorSelect()).toHaveValue('edwardian')
    expect(projectSelect()).toHaveValue('victorian')

    undo()

    expect(floor('g')).not.toHaveProperty('periodOverride')
    expect(session.canUndo()).toBe(false)
  })

  it('removes the period of the floor on Inherit, and undo brings it back', async () => {
    const { floor, undo } = renderHouse({ groundPeriod: 'edwardian' })
    expect(floorSelect()).toHaveValue('edwardian')

    await choose(floorSelect(), 'Inherit (Victorian)')

    expect(floor('g')).not.toHaveProperty('periodOverride')

    undo()

    expect(floor('g')?.periodOverride).toBe('edwardian')
    expect(floorSelect()).toHaveValue('edwardian')
  })

  it('follows the active floor, so a choice lands on the new floor alone', async () => {
    const { activeFloor, floor } = renderHouse({ groundPeriod: 'edwardian' })

    act(() => activeFloor.setActiveFloorId('u'))
    expect(selectedText(floorSelect())).toBe('Inherit (Victorian)')

    await choose(floorSelect(), 'Interwar, c. 1918-1945')

    expect(floor('u')?.periodOverride).toBe('interwar')
    expect(floor('g')?.periodOverride).toBe('edwardian')
  })
})

describe('Inspector periods that are stored but not offered', () => {
  it('shows unlisted periods as unknown with their stored id, without writing the project', () => {
    const { session, before } = renderHouse({ period: 'modern', groundPeriod: 'stone-age' })

    expect(selectedText(projectSelect())).toBe('Unknown (modern)')
    expect(selectedText(floorSelect())).toBe('Unknown (stone-age)')
    expect(session.getProject()).toEqual(before)
    expect(session.canUndo()).toBe(false)
  })

  it('drops the unlisted project period after a pick, and undo brings it back', async () => {
    const { undo } = renderHouse({ period: 'modern' })
    const unlisted = () =>
      within(projectSelect()).queryByRole('option', { name: 'Unknown (modern)' })

    await choose(projectSelect(), 'Victorian, c. 1837-1901')
    expect(unlisted()).toBeNull()

    undo()

    expect(unlisted()).toBeInTheDocument()
    expect(projectSelect()).toHaveValue('modern')
  })

  it('shows Not set for a floor stored as unknown until Inherit removes it', async () => {
    const { session, before, floor } = renderHouse({ groundPeriod: 'unknown' })
    expect(selectedText(floorSelect())).toBe('Not set')
    expect(session.getProject()).toEqual(before)
    expect(session.canUndo()).toBe(false)

    await choose(floorSelect(), 'Inherit (Victorian)')

    expect(floor('g')).not.toHaveProperty('periodOverride')
    expect(within(floorSelect()).queryByRole('option', { name: 'Not set' })).toBeNull()
  })
})

describe('Inspector building period and what is already drawn', () => {
  it('leaves the porch and the roof as they were', async () => {
    const edges = CORNERS.map((start) => ({ start }))
    const drawn = {
      porches: [createPorch({ edges, deckDrop: 200 })],
      roofs: [createRoof({ edges, pitch: 0.5, overhang: 300 })],
    }
    const { session, floor } = renderHouse({ drawn })

    await choose(projectSelect(), 'Interwar, c. 1918-1945')
    await choose(floorSelect(), 'Edwardian, c. 1901-1918')

    expect(session.getProject().meta.period).toBe('interwar')
    expect(floor('g')?.periodOverride).toBe('edwardian')
    expect({ porches: floor('g')?.porches, roofs: floor('g')?.roofs }).toEqual(drawn)
  })
})
