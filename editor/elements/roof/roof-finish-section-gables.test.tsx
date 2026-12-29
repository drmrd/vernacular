import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import { solidTreatment, type SurfaceRef } from '../../../core'
import { sampleRoof } from '../../../core/roof/roof-samples-test-support'
import { roofOfCorners } from '../../../core/roof/joined-roof-samples-test-support'
import { gutteredHipRoof } from '../../../core/roof/roof-gutter-samples-test-support'
import { mansardDeckRoof } from '../../../core/roof/two-plane-roof-samples-test-support'
import { DISTINCT_COLORS } from '../../paint/cladding-values-fixtures-test-support'
import {
  EAST_INSIDE,
  EAST_OUTSIDE,
  ROOF,
  WEST_INSIDE,
  eastGableWall,
  gableSide,
  gableWallsOf,
  partsOf,
  press,
  pressedSides,
  renderGables,
  sideLabels,
} from './roof-finish-section-gables-test-support'
import { optionLabels, pressedOptions } from './roof-finish-section-two-plane-test-support'

afterEach(cleanup)

const PLANES = ['Whole roof', 'Plane 1', 'Plane 2']
const HIP_PLANES = ['Whole roof', 'Plane 1', 'Plane 2', 'Plane 3', 'Plane 4']
const NORTH_BEARING_QUARTER_TURN = Math.PI / 2

/** A roof whose east end comes to a blunt point, with a gable on each of its two edges. */
const TWO_EAST_GABLES = roofOfCorners('roof-blunt', [
  { point: { x: 0, y: 0 }, kind: 'eave' },
  { point: { x: 9500, y: 0 }, kind: 'gable' },
  { point: { x: 10000, y: 3000 }, kind: 'gable' },
  { point: { x: 9500, y: 6000 }, kind: 'eave' },
  { point: { x: 0, y: 6000 }, kind: 'eave' },
])

function flattened() {
  const wall = eastGableWall()
  const parts = wall.parts.map((part) => ({
    ...part,
    corners: part.corners.map((corner) => ({ ...corner, top: corner.bottom })),
  }))
  return { ...wall, parts }
}

describe('RoofFinishSection options for gable walls and trim', () => {
  it('ends "Applies to" with one button for each gable wall and then "Trim"', () => {
    renderGables()

    expect(optionLabels()).toEqual([...PLANES, 'East gable', 'West gable', 'Trim'])
  })

  it('numbers two gables that are on one side', () => {
    renderGables({ roof: TWO_EAST_GABLES })

    expect(gableWallsOf(TWO_EAST_GABLES)).toHaveLength(2)
    expect(optionLabels().filter((label) => label?.includes('gable'))).toEqual([
      'East gable 1',
      'East gable 2',
    ])
  })

  it('names the gables by the compass of the site when north is turned', () => {
    renderGables({ parts: partsOf(ROOF, { northBearing: NORTH_BEARING_QUARTER_TURN }) })

    expect(optionLabels()).toEqual([...PLANES, 'South gable', 'North gable', 'Trim'])
  })

  it.each([
    ['is listed twice', [eastGableWall(), eastGableWall()], ['East gable']],
    ['has no height anywhere', [flattened()], []],
    ['stands on an edge the roof lacks', [{ ...eastGableWall(), edgeId: 'no-such-edge' }], []],
  ])('offers each gable once, and none for a wall that %s', (_, gableWalls, buttons) => {
    renderGables({ parts: partsOf(ROOF, { gableWalls }) })

    expect(optionLabels()).toEqual([...PLANES, ...buttons, 'Trim'])
  })

  it('offers no gable on a hip roof', () => {
    const hip = sampleRoof()

    renderGables({ roof: hip })

    expect(gableWallsOf(hip)).toEqual([])
    expect(optionLabels()).toEqual([...HIP_PLANES, 'Trim'])
  })

  it('leaves out "Trim" for a roof that draws none', () => {
    renderGables({ parts: partsOf(ROOF, { hasTrim: false }) })

    expect(optionLabels()).toEqual([...PLANES, 'East gable', 'West gable'])
  })

  it('offers the roof alone without the parts', () => {
    renderGables({ parts: null })

    expect(optionLabels()).toEqual(PLANES)
  })
})

describe('RoofFinishSection "Gable side"', () => {
  it('starts on Outside for a chosen gable', async () => {
    const { store } = renderGables()

    await press('East gable')

    expect(store.getActiveSurface()).toStrictEqual(EAST_OUTSIDE)
    expect(sideLabels()).toEqual(['Outside', 'Inside'])
    expect(pressedSides()).toEqual(['Outside'])
  })

  it('follows the active surface', () => {
    renderGables({ active: EAST_INSIDE })

    expect(pressedOptions()).toEqual(['East gable'])
    expect(pressedSides()).toEqual(['Inside'])
  })

  it('keeps the side when another gable is chosen', async () => {
    const { store } = renderGables({ active: EAST_OUTSIDE })

    await press('Inside')
    expect(store.getActiveSurface()).toStrictEqual(EAST_INSIDE)
    await press('West gable')

    expect(store.getActiveSurface()).toStrictEqual(WEST_INSIDE)
    expect(pressedSides()).toEqual(['Inside'])
  })

  it.each(['Whole roof', 'Plane 1', 'Trim'])('is not shown once %s is chosen', async (option) => {
    renderGables({ active: EAST_OUTSIDE })
    expect(sideLabels()).toEqual(['Outside', 'Inside'])

    await press(option)

    expect(pressedOptions()).toEqual([option])
    expect(screen.queryByRole('group', { name: 'Gable side' })).not.toBeInTheDocument()
  })
})

describe('RoofFinishSection beside the gable walls and the trim', () => {
  it('shows the whole roof when the side of the active gable is now an eave', () => {
    renderGables({ active: gableSide('south', 'outside') })

    expect(pressedOptions()).toEqual(['Whole roof'])
    expect(screen.queryByRole('group', { name: 'Gable side' })).not.toBeInTheDocument()
  })

  const lined = gutteredHipRoof()
  const decked = mansardDeckRoof()

  it.each<[string, typeof ROOF, SurfaceRef]>([
    ['the whole roof', ROOF, { kind: 'roof-plane', roofId: ROOF.id }],
    ['a plane', ROOF, { kind: 'roof-plane', roofId: ROOF.id, edgeId: 'south' }],
    ['the deck', decked, { kind: 'roof-deck', roofId: decked.id }],
    ['the gutter lining', lined, { kind: 'roof-gutter', roofId: lined.id }],
  ])('offers no sheen and no images on %s', (_, roof, surface) => {
    const finish = solidTreatment(DISTINCT_COLORS[0]!.color, 'matte')

    renderGables({ roof, active: surface, paint: [[surface, finish]] })

    expect(screen.getByLabelText('Search colors')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Finish' })).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Image texture' })).not.toBeInTheDocument()
  })
})
