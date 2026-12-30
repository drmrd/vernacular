import { describe, it, expect, afterEach } from 'vitest'
import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Porch, PorchCheekWalls, PorchSteps } from '../../../core'
import {
  porchWithFlightsOnTwoSides,
  samplePorch,
} from '../../../core/porch/porch-samples-test-support'
import { enterLength, metersText, renderPorch, storedPorch } from './porch-inspector-test-support'

afterEach(cleanup)

const DEFAULT_WALLS: PorchCheekWalls = { top: 'sloped', height: 200, thickness: 200 }
const OWN_WALLS: PorchCheekWalls = { top: 'level', height: 100, thickness: 150 }
const NEW_HEIGHT_MM = 120
const NEW_THICKNESS_MM = 150
const HEIGHT_FIELD = 'Cheek wall height'
const THICKNESS_FIELD = 'Cheek wall thickness'

function withFlights(porch: Porch, changes: Partial<PorchSteps>): Porch {
  return { ...porch, steps: porch.steps.map((flight) => ({ ...flight, ...changes })) }
}

/** The sample porch, its south flight in stone unless changed. */
const stonePorch = (changes: Partial<PorchSteps> = {}) =>
  withFlights(samplePorch(), { material: 'stone', ...changes })

/** Stone flights on the south and east sides, each with the walls given. */
const twoStoneFlights = (changes: Partial<PorchSteps> = {}) =>
  withFlights(porchWithFlightsOnTwoSides(), { material: 'stone', ...changes })

function withEastWalls(porch: Porch, cheekWalls: PorchCheekWalls): Porch {
  return {
    ...porch,
    steps: porch.steps.map((flight) =>
      flight.edgeId === 'east' ? { ...flight, cheekWalls } : flight,
    ),
  }
}

function flightGroup(name = 'South steps') {
  const steps = screen.getByRole('group', { name: 'Steps' })
  return within(within(steps).getByRole('group', { name }))
}

const wallsBox = (name?: string) => flightGroup(name).getByRole('checkbox', { name: 'Cheek walls' })

function topChoice(label: 'Sloped' | 'Level', name?: string) {
  const top = flightGroup(name).getByRole('group', { name: 'Cheek wall top' })
  return within(top).getByRole('button', { name: label })
}

function expectNoWallControls() {
  const group = flightGroup()
  expect(group.queryByRole('group', { name: 'Cheek wall top' })).not.toBeInTheDocument()
  expect(group.queryByLabelText(HEIGHT_FIELD)).not.toBeInTheDocument()
  expect(group.queryByLabelText(THICKNESS_FIELD)).not.toBeInTheDocument()
}

async function press(element: HTMLElement) {
  await userEvent.setup().click(element)
}

async function chooseMaterial(name: string) {
  const select = flightGroup().getByRole('combobox', { name: 'Material' })
  await userEvent.setup().selectOptions(select, name)
}

describe('Porch inspector "Cheek walls" of a flight', () => {
  it.each(['stone', 'masonry'])(
    'is a clear box with no other cheek wall control on a %s flight with no walls',
    (material) => {
      renderPorch(stonePorch({ material }))

      expect(wallsBox()).not.toBeChecked()
      expectNoWallControls()
    },
  )

  it.each<[string, Partial<PorchSteps>]>([
    ['with no material', {}],
    ['of wood', { material: 'wood' }],
    ['of an unknown material', { material: 'invented-material' }],
    ['with no material that stores cheek walls', { cheekWalls: DEFAULT_WALLS }],
    ['of wood that stores cheek walls', { material: 'wood', cheekWalls: DEFAULT_WALLS }],
    [
      'of an unknown material that stores cheek walls',
      { material: 'invented-material', cheekWalls: DEFAULT_WALLS },
    ],
  ])('is absent from a flight %s', (_case, changes) => {
    renderPorch(withFlights(samplePorch(), changes))

    expect(flightGroup().queryByRole('checkbox', { name: 'Cheek walls' })).not.toBeInTheDocument()
    expectNoWallControls()
  })

  it('comes after "Material" and before "Remove" in the group of a flight', () => {
    renderPorch(stonePorch())
    const material = flightGroup().getByRole('combobox', { name: 'Material' })
    const remove = flightGroup().getByRole('button', { name: 'Remove south steps' })

    expect(material.compareDocumentPosition(wallsBox())).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(wallsBox().compareDocumentPosition(remove)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it('stores the default walls on the checked flight only, in one undo step', async () => {
    const porch = twoStoneFlights()
    const { session } = renderPorch(porch)

    await press(wallsBox('East steps'))

    expect(storedPorch(session)).toStrictEqual(withEastWalls(porch, DEFAULT_WALLS))
    expect(wallsBox('East steps')).toBeChecked()
    expect(wallsBox('South steps')).not.toBeChecked()
    act(() => session.undo())
    expect(storedPorch(session)).toStrictEqual(porch)
    expect(session.canUndo()).toBe(false)
  })

  it('removes the stored walls when unchecked, and one undo brings their values back', async () => {
    const porch = stonePorch({ cheekWalls: OWN_WALLS })
    const { session } = renderPorch(porch)

    await press(wallsBox())

    expect(storedPorch(session)).toStrictEqual(stonePorch())
    expect(wallsBox()).not.toBeChecked()
    expectNoWallControls()
    act(() => session.undo())
    expect(storedPorch(session)).toStrictEqual(porch)
    expect(session.canUndo()).toBe(false)
  })
})

describe('Porch inspector cheek wall controls', () => {
  it('show the stored top, height, and thickness under a checked box', () => {
    renderPorch(stonePorch({ cheekWalls: OWN_WALLS }))
    const height = flightGroup().getByLabelText(HEIGHT_FIELD)
    const thickness = flightGroup().getByLabelText(THICKNESS_FIELD)

    expect(wallsBox()).toBeChecked()
    expect(topChoice('Level')).toHaveAttribute('aria-pressed', 'true')
    expect(topChoice('Sloped')).toHaveAttribute('aria-pressed', 'false')
    expect(height).toHaveValue(metersText(OWN_WALLS.height))
    expect(thickness).toHaveValue(metersText(OWN_WALLS.thickness))
    const inputId = 'porch-steps-porch-sample-front-steps-cheek-wall'
    expect(height).toHaveAttribute('id', `${inputId}-height`)
    expect(thickness).toHaveAttribute('id', `${inputId}-thickness`)
  })

  it('store a chosen "Level" on that flight only and keep the numbers, in one undo step', async () => {
    const porch = twoStoneFlights({ cheekWalls: DEFAULT_WALLS })
    const { session } = renderPorch(porch)

    await press(topChoice('Level', 'East steps'))

    expect(storedPorch(session)).toStrictEqual(
      withEastWalls(porch, { ...DEFAULT_WALLS, top: 'level' }),
    )
    act(() => session.undo())
    expect(storedPorch(session)).toStrictEqual(porch)
    expect(session.canUndo()).toBe(false)
  })

  it('send no command when the current top is pressed again', async () => {
    const porch = stonePorch({ cheekWalls: DEFAULT_WALLS })
    const { session } = renderPorch(porch)

    await press(topChoice('Sloped'))

    expect(session.canUndo()).toBe(false)
    expect(storedPorch(session)).toStrictEqual(porch)
  })

  it.each<[string, Partial<PorchCheekWalls>, number]>([
    [HEIGHT_FIELD, { height: NEW_HEIGHT_MM }, NEW_HEIGHT_MM],
    [THICKNESS_FIELD, { thickness: NEW_THICKNESS_MM }, NEW_THICKNESS_MM],
  ])('store a typed "%s" and keep the rest, in one undo step', async (label, change, typed) => {
    const porch = twoStoneFlights({ cheekWalls: DEFAULT_WALLS })
    const { session } = renderPorch(porch)

    await enterLength(label, typed, flightGroup('East steps'))

    expect(storedPorch(session)).toStrictEqual(
      withEastWalls(porch, { ...DEFAULT_WALLS, ...change }),
    )
    act(() => session.undo())
    expect(storedPorch(session)).toStrictEqual(porch)
    expect(session.canUndo()).toBe(false)
  })

  it("show the rule's sentence on a thickness of 0 and leave the porch as it was", async () => {
    const porch = stonePorch({ cheekWalls: DEFAULT_WALLS })
    const { session } = renderPorch(porch)

    await enterLength(THICKNESS_FIELD, 0, flightGroup())

    const thickness = flightGroup().getByLabelText(THICKNESS_FIELD)
    expect(thickness).toHaveAttribute('aria-invalid', 'true')
    expect(thickness).toHaveAccessibleDescription('The cheek wall thickness must be above 0')
    expect(storedPorch(session)).toStrictEqual(porch)
    expect(session.canUndo()).toBe(false)
  })

  it('hide while the flight is wood, keep their values, and show them again in stone', async () => {
    const { session } = renderPorch(stonePorch({ cheekWalls: OWN_WALLS }))

    await chooseMaterial('Wood')

    expect(flightGroup().queryByRole('checkbox', { name: 'Cheek walls' })).not.toBeInTheDocument()
    expectNoWallControls()
    expect(storedPorch(session)?.steps[0]?.cheekWalls).toStrictEqual(OWN_WALLS)
    await chooseMaterial('Stone')
    expect(wallsBox()).toBeChecked()
    expect(topChoice('Level')).toHaveAttribute('aria-pressed', 'true')
    expect(flightGroup().getByLabelText(HEIGHT_FIELD)).toHaveValue(metersText(OWN_WALLS.height))
    expect(flightGroup().getByLabelText(THICKNESS_FIELD)).toHaveValue(
      metersText(OWN_WALLS.thickness),
    )
  })
})
