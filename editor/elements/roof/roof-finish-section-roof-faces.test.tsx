import { describe, it, expect, afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'
import { createSurfaceSelectionStore } from '../../../bridge'
import {
  createRoof,
  twoPlaneRoofPresetFor,
  type PeriodId,
  type Roof,
  type SurfaceRef,
} from '../../../core'
import {
  crossWingRoof,
  mansardDeckRoof,
  mansardRoof,
} from '../../../core/roof/two-plane-roof-samples-test-support'
import {
  optionLabels,
  pressedOptions,
  renderSection,
} from './roof-finish-section-two-plane-test-support'
import { renderRoofInspector } from './roof-inspector-two-plane-test-support'

afterEach(cleanup)

const BAY_BACK_LEFT_MM = 1800
const BAY_FRONT_LEFT_MM = 2400
const BAY_FRONT_RIGHT_MM = 3600
const BAY_BACK_RIGHT_MM = 4200
const BAY_FRONT_MM = -600
const BREAK_ABOVE_THE_RIDGE_MM = 20000
const UPPER_PITCH = 0.5

/** The 600 mm deep canted bay of a ground floor, with a mansard roof of a period on it. */
function bayMansardRoof(period: PeriodId): Roof {
  const preset = twoPlaneRoofPresetFor(period, 'mansard')
  return createRoof({
    id: 'bay',
    edges: [
      { id: 'bay-left', start: { x: BAY_BACK_LEFT_MM, y: 0 }, kind: 'eave' },
      { id: 'bay-front', start: { x: BAY_FRONT_LEFT_MM, y: BAY_FRONT_MM }, kind: 'eave' },
      { id: 'bay-right', start: { x: BAY_FRONT_RIGHT_MM, y: BAY_FRONT_MM }, kind: 'eave' },
      { id: 'bay-wall', start: { x: BAY_BACK_RIGHT_MM, y: 0 }, kind: 'abutting' },
    ],
    pitch: preset.pitch,
    overhang: 0,
    rakeOverhang: 0,
    profile: preset.profile,
  })
}

const LOWER_PLANES_OF_THE_BAY = [
  'Whole roof',
  'Plane 1 (lower)',
  'Plane 2 (lower)',
  'Plane 3 (lower)',
]

describe('RoofFinishSection of a two-plane roof whose slopes meet below the break', () => {
  it.each(['victorian', 'edwardian'] as const)(
    'lists only the lower planes of a canted bay in the %s period, with no deck and no upper planes',
    (period) => {
      renderSection(bayMansardRoof(period))

      expect(optionLabels()).toEqual(LOWER_PLANES_OF_THE_BAY)
    },
  )

  it.each([
    { name: 'a deck', pitchAbove: 0 },
    { name: 'sloping upper planes', pitchAbove: UPPER_PITCH },
  ])(
    'lists only the lower planes of a mansard with a break above the ridge and $name above it',
    ({ pitchAbove }) => {
      const roof = mansardRoof()
      renderSection({
        ...roof,
        profile: { breaks: [{ height: BREAK_ABOVE_THE_RIDGE_MM, pitchAbove }] },
      })

      expect(optionLabels()).toEqual([
        'Whole roof',
        'Plane 1 (lower)',
        'Plane 2 (lower)',
        'Plane 3 (lower)',
        'Plane 4 (lower)',
      ])
    },
  )

  it('still lists the deck of a roof that has one', () => {
    renderSection(mansardDeckRoof())

    expect(optionLabels()).toContain('Deck')
  })

  it.each([
    {
      name: 'deck',
      period: 'victorian',
      surface: { kind: 'roof-deck', roofId: 'bay' } satisfies SurfaceRef,
    },
    {
      name: 'upper plane',
      period: 'edwardian',
      surface: {
        kind: 'roof-plane',
        roofId: 'bay',
        edgeId: 'bay-front',
        tier: 1,
      } satisfies SurfaceRef,
    },
  ] as const)(
    'shows the whole roof as chosen when the active $name has no face on the roof',
    ({ period, surface }) => {
      const store = createSurfaceSelectionStore()
      store.select(surface)

      renderSection(bayMansardRoof(period), { store })

      expect(pressedOptions()).toEqual(['Whole roof'])
    },
  )
})

describe('Roof inspector finish list of a two-plane roof that a wing covers in part', () => {
  it('keeps every plane of the roof in the list, since the roof alone has a face for each', () => {
    renderRoofInspector(mansardRoof(), { otherRoofs: [crossWingRoof()] })

    expect(optionLabels()).toEqual([
      'Whole roof',
      'Plane 1 (lower)',
      'Plane 2 (lower)',
      'Plane 3 (lower)',
      'Plane 4 (lower)',
      'Plane 1 (upper)',
      'Plane 2 (upper)',
      'Plane 3 (upper)',
      'Plane 4 (upper)',
    ])
  })
})
