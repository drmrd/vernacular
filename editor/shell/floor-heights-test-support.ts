// Test-only support for the suites of the floor heights section of the inspector. Nothing
// outside a test imports this.
import { act, screen, within } from '@testing-library/react'
import { createEmptyProject, createFloor, type Floor, type UnitSystem } from '../../core'
import { renderInspectorOn } from './inspector-test-support'

interface FloorSpec {
  id: string
  elevation: number
  ceiling: number
}

export function storyFloor({ id, elevation, ceiling }: FloorSpec): Floor {
  return createFloor(id, { id, elevation, defaultCeilingHeight: ceiling })
}

/** A floor at 0 with a 2.4 m ceiling under a floor at 2.7 m, which leaves 0.3 m between them. */
export const LOWER = storyFloor({ id: 'g', elevation: 0, ceiling: 2400 })
export const UPPER = storyFloor({ id: 'u', elevation: 2700, ceiling: 2200 })

interface HouseOptions {
  units?: UnitSystem
  /** The first floor of the list starts active when this is absent. */
  active?: string
}

/** The inspector with nothing selected, over a house of the given floors. */
export function renderHouse(floors: readonly Floor[], options: HouseOptions = {}) {
  const project = createEmptyProject({
    name: 'Invented house',
    units: options.units ?? 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = structuredClone([...floors])
  const rendered = renderInspectorOn(project)
  const activate = (floorId: string) => {
    act(() => rendered.activeFloor.setActiveFloorId(floorId))
  }
  if (options.active !== undefined) activate(options.active)
  const ceilingOf = (floorId: string) =>
    rendered.session.getProject().floors.find((floor) => floor.id === floorId)?.defaultCeilingHeight
  const elevationOf = (floorId: string) =>
    rendered.session.getProject().floors.find((floor) => floor.id === floorId)?.elevation
  /** The elevation of every floor, in the order of the list. */
  const elevations = () => rendered.session.getProject().floors.map((floor) => floor.elevation)
  return { ...rendered, activate, ceilingOf, elevationOf, elevations }
}

export const floorHeights = () => screen.getByRole('group', { name: 'Floor heights' })

export const queryFloorHeights = () => screen.queryByRole('group', { name: 'Floor heights' })

export const ceilingField = () =>
  within(floorHeights()).getByRole('textbox', { name: 'Ceiling height' })

export const structureField = () =>
  within(floorHeights()).getByRole('textbox', { name: 'Floor structure above' })

export const queryStructureField = () =>
  within(floorHeights()).queryByRole('textbox', { name: 'Floor structure above' })

export const storyField = () =>
  within(floorHeights()).getByRole('textbox', { name: 'Story height' })

export const queryStoryField = () =>
  within(floorHeights()).queryByRole('textbox', { name: 'Story height' })
