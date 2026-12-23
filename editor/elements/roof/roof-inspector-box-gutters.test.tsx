import { describe, it, expect, afterEach, vi } from 'vitest'
import { screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  ROOF_KIND_ID,
  createEmptyProject,
  createFloor,
  setRoofEdgeGutters,
  type PeriodId,
  type Project,
  type Roof,
  type RoofEdgeKind,
  type RoofGutter,
} from '../../../core'
import { sampleRoof } from '../../../core/roof/roof-samples-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { roofEditor } from './roof-editor'

afterEach(cleanup)

const ROOF_REF = { kind: ROOF_KIND_ID, id: 'roof-sample' }
const HINT =
  'A box gutter is a lined trough set into the top of the roof along an eave. It does not show from the ground.'
const VICTORIAN: RoofGutter = { kind: 'box', width: 200, depth: 125, liner: 'terne' }
const POSTWAR: RoofGutter = { kind: 'box', width: 150, depth: 100, liner: 'epdm' }
const OWN_GUTTER: RoofGutter = { kind: 'box', width: 175, depth: 90, liner: 'copper' }
const GABLE_ENDS: Record<string, RoofEdgeKind> = { east: 'gable', west: 'gable' }

/** The sample roof with a gutter on each named side. */
function roofWith(
  gutters: Record<string, RoofGutter> = {},
  kinds: Record<string, RoofEdgeKind> = {},
): Roof {
  const roof = sampleRoof(kinds)
  const outline = roof.outline.map((edge) => {
    const gutter = gutters[edge.id]
    return gutter === undefined ? edge : { ...edge, gutter }
  })
  return { ...roof, outline }
}

const everySide = (gutter: RoofGutter): Record<string, RoofGutter> => ({
  south: gutter,
  east: gutter,
  north: gutter,
  west: gutter,
})

/** A Victorian house with the roof on its upper floor, which may have a period of its own. */
function projectWith(roof: Roof, upperPeriod?: PeriodId): Project {
  const project = createEmptyProject({
    name: 'T',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const upper = { ...createFloor('Upper', { id: 'upper' }), roofs: [roof] }
  project.floors = [
    createFloor('Ground', { id: 'ground' }),
    upperPeriod === undefined ? upper : { ...upper, periodOverride: upperPeriod },
  ]
  return project
}

function renderRoof(roof: Roof, upperPeriod?: PeriodId) {
  const dispatch = vi.fn()
  renderElementInspector(roofEditor, {
    project: projectWith(roof, upperPeriod),
    element: ROOF_REF,
    activeFloorId: 'upper',
    dispatch,
  })
  return { dispatch }
}

const gutterGroup = () => screen.getByRole('group', { name: 'Gutters' })

const allEavesBox = () =>
  within(gutterGroup()).getByRole('checkbox', { name: 'Box gutters on all eaves' })

const pressAllEaves = () => userEvent.setup().click(allEavesBox())

const commandFor = (gutters: Record<string, RoofGutter | null>) =>
  setRoofEdgeGutters('upper', 'roof-sample', gutters)

describe('Roof inspector "Gutters" group', () => {
  it('says what a box gutter is and that it does not show from the ground', () => {
    renderRoof(roofWith())

    expect(within(gutterGroup()).getByText(HINT)).toBeInTheDocument()
  })

  it.each([
    { label: 'a roof with no gutter', roof: roofWith() },
    { label: 'a gable roof with no gutter', roof: roofWith({}, GABLE_ENDS) },
  ])('leaves the box unchecked for $label', ({ roof }) => {
    renderRoof(roof)

    expect(allEavesBox()).not.toBeChecked()
    expect(allEavesBox()).not.toBePartiallyChecked()
  })

  it.each([
    { label: 'all four eaves of a hip', roof: roofWith(everySide(OWN_GUTTER)) },
    {
      label: 'both eaves of a gable roof',
      roof: roofWith({ south: VICTORIAN, north: OWN_GUTTER }, GABLE_ENDS),
    },
  ])('checks the box for gutters on $label', ({ roof }) => {
    renderRoof(roof)

    expect(allEavesBox()).toBeChecked()
    expect(allEavesBox()).not.toBePartiallyChecked()
  })

  it('partly checks the box when only some eaves have a gutter', () => {
    renderRoof(roofWith({ east: VICTORIAN }))

    expect(allEavesBox()).toBePartiallyChecked()
  })
})

describe('Roof inspector "Box gutters on all eaves"', () => {
  it('gives each eave the gutter of the period, and no gable or abutting side', async () => {
    const { dispatch } = renderRoof(roofWith({}, { north: 'abutting', east: 'gable' }))

    await pressAllEaves()

    expect(dispatch.mock.calls).toStrictEqual([[commandFor({ south: VICTORIAN, west: VICTORIAN })]])
  })

  it('takes the period of the floor that holds the roof', async () => {
    const { dispatch } = renderRoof(roofWith({}, GABLE_ENDS), 'postwar')

    await pressAllEaves()

    expect(dispatch.mock.calls).toStrictEqual([[commandFor({ south: POSTWAR, north: POSTWAR })]])
  })

  it('gives the eaves without a gutter the one that the other eaves share', async () => {
    const { dispatch } = renderRoof(roofWith({ east: OWN_GUTTER, west: OWN_GUTTER }))

    await pressAllEaves()

    expect(dispatch.mock.calls).toStrictEqual([
      [commandFor({ south: OWN_GUTTER, north: OWN_GUTTER })],
    ])
  })

  it.each([
    { label: 'width', other: { width: 150 } },
    { label: 'depth', other: { depth: 100 } },
    { label: 'liner', other: { liner: 'lead' as const } },
  ])('copies one gutter, but the period once two differ in $label', async ({ other }) => {
    const one = renderRoof(roofWith({ east: OWN_GUTTER }))
    await pressAllEaves()
    expect(one.dispatch.mock.calls).toStrictEqual([
      [commandFor({ south: OWN_GUTTER, north: OWN_GUTTER, west: OWN_GUTTER })],
    ])
    cleanup()

    const two = renderRoof(roofWith({ east: OWN_GUTTER, west: { ...OWN_GUTTER, ...other } }))
    await pressAllEaves()

    expect(two.dispatch.mock.calls).toStrictEqual([
      [commandFor({ south: VICTORIAN, north: VICTORIAN })],
    ])
  })

  it('takes the gutter off every eave, and names no gable, when every eave has one', async () => {
    const { dispatch } = renderRoof(roofWith({ south: VICTORIAN, north: OWN_GUTTER }, GABLE_ENDS))

    await pressAllEaves()

    expect(dispatch.mock.calls).toStrictEqual([[commandFor({ south: null, north: null })]])
  })
})
