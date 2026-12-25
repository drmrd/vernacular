import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  assignSurfacePaint,
  assignSurfaceTreatment,
  checkedPorch,
  clearSurfacePaint,
  solidTreatment,
  type Porch,
  type RoofProfile,
  type SurfaceRef,
} from '../../../core'
import {
  entryBayPorch,
  wrapAroundPorch,
} from '../../../core/porch/porch-inside-corner-samples-test-support'
import { porchWithGable, samplePorch } from '../../../core/porch/porch-samples-test-support'
import { distinctSwatches } from '../chimney/chimney-inspector-test-support'
import {
  exactTreatments,
  SHINGLES,
  SLATE,
} from '../roof/roof-finish-section-two-plane-test-support'
import {
  activeStore,
  expectOneCommand,
  planeButton,
  planeLabels,
  pressedParts,
  pressedPlanes,
  renderSection,
} from './porch-finish-section-test-support'

afterEach(cleanup)

const QUARTER_TURN_RADIANS = Math.PI / 2
const [ROOF_COLOR, OWN_COLOR] = distinctSwatches()
const ROOF: SurfaceRef = { kind: 'porch-roof', porchId: 'porch-sample' }
const SOUTH: SurfaceRef = { kind: 'porch-roof', porchId: 'porch-sample', edgeId: 'south' }
const EAST: SurfaceRef = { kind: 'porch-roof', porchId: 'porch-sample', edgeId: 'east' }
const UPPER_SOUTH: SurfaceRef = { ...SOUTH, tier: 1 }
const ROOF_DECK: SurfaceRef = { kind: 'porch-roof-deck', porchId: 'porch-sample' }
const CEILING: SurfaceRef = { kind: 'porch-ceiling', porchId: 'porch-sample' }
const UPPER_PROFILE: RoofProfile = { breaks: [{ height: 600, pitchAbove: 0.25 }] }
const FLAT_TOP_PROFILE: RoofProfile = { breaks: [{ height: 600, pitchAbove: 0 }] }
const LOWER_PLANES = ['South plane (lower)', 'East plane (lower)', 'West plane (lower)']

function profiledPorch(profile: RoofProfile): Porch {
  return samplePorch({ roof: { pitch: 3, overhang: 60, profile } })
}

function withEaves(porch: Porch, ...edgeIds: string[]): Porch {
  const outline = porch.outline.map((edge) =>
    edgeIds.includes(edge.id) ? { ...edge, roofEdge: 'eave' as const } : edge,
  )
  return checkedPorch({ ...porch, outline })
}

function swatch(of: typeof ROOF_COLOR): HTMLElement {
  return screen.getByRole('button', { name: of.name })
}

function sameAsTheRoof(): HTMLElement | null {
  return screen.queryByRole('button', { name: 'Same as the roof' })
}

describe('the planes of a porch roof in the Finish section', () => {
  it('are not listed while another part is chosen', () => {
    renderSection()

    expect(screen.queryByRole('group', { name: 'Roof plane' })).not.toBeInTheDocument()
  })

  it('are the whole roof, chosen at first, and each plane by the side it faces', () => {
    renderSection({ store: activeStore(ROOF) })

    expect(planeLabels()).toEqual(['Whole roof', 'South plane', 'East plane', 'West plane'])
    expect(pressedPlanes()).toEqual(['Whole roof'])
  })

  it('turn their names with the north bearing', () => {
    renderSection({ store: activeStore(ROOF), northBearing: QUARTER_TURN_RADIANS })

    expect(planeLabels()).toEqual(['Whole roof', 'West plane', 'South plane', 'North plane'])
  })

  it('list the upper planes after the lower ones on a roof with a profile', () => {
    renderSection({ porch: profiledPorch(UPPER_PROFILE), store: activeStore(ROOF) })

    expect(planeLabels()).toEqual([
      'Whole roof',
      ...LOWER_PLANES,
      'South plane (upper)',
      'East plane (upper)',
      'West plane (upper)',
    ])
  })

  it('end with the roof deck on a roof with a flat top', () => {
    renderSection({ porch: profiledPorch(FLAT_TOP_PROFILE), store: activeStore(ROOF) })

    expect(planeLabels()).toEqual(['Whole roof', ...LOWER_PLANES, 'Roof deck'])
  })

  it('number the sides that face one way, counting a gable side that has no plane', () => {
    const roof: SurfaceRef = { kind: 'porch-roof', porchId: 'porch-entry-bay' }

    renderSection({
      porch: porchWithGable(entryBayPorch(), 'east-end'),
      store: activeStore(roof),
    })

    expect(planeLabels()).toEqual([
      'Whole roof',
      'South plane 1',
      'West plane 1',
      'South plane 2',
      'East plane 1',
      'West plane 2',
    ])
  })
})

describe('a porch roof plane over an attached edge with an eave', () => {
  it('is named by the side it faces', () => {
    renderSection({ porch: withEaves(samplePorch(), 'north'), store: activeStore(ROOF) })

    expect(planeLabels()).toEqual([
      'Whole roof',
      'South plane',
      'East plane',
      'North plane',
      'West plane',
    ])
  })

  it('is numbered after the open sides that face the same way', () => {
    const roof: SurfaceRef = { kind: 'porch-roof', porchId: 'porch-wrap-around' }

    renderSection({
      porch: withEaves(wrapAroundPorch(), 'south-wall', 'west-wall'),
      store: activeStore(roof),
    })

    expect(planeLabels()).toEqual([
      'Whole roof',
      'South plane',
      'East plane 1',
      'North plane 2',
      'East plane 2',
      'North plane 1',
      'West plane',
    ])
  })
})

describe('the chosen plane of a porch roof', () => {
  it.each<[string, Porch, SurfaceRef]>([
    ['East plane', samplePorch(), EAST],
    ['South plane (upper)', profiledPorch(UPPER_PROFILE), UPPER_SOUTH],
    ['Roof deck', profiledPorch(FLAT_TOP_PROFILE), ROOF_DECK],
  ])('becomes %s when it is pressed, with Roof still chosen', async (label, porch, surface) => {
    const user = userEvent.setup()
    const dispatch = vi.fn()
    const store = activeStore(ROOF)
    renderSection({ porch, store, dispatch })

    await user.click(planeButton(label))

    expect(store.getActiveSurface()).toEqual(surface)
    expect(pressedPlanes()).toEqual([label])
    expect(pressedParts()).toEqual(['Roof'])
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('gives way to the whole roof when Whole roof is pressed', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn()
    const store = activeStore(EAST)
    renderSection({ store, dispatch })

    await user.click(planeButton('Whole roof'))

    expect(store.getActiveSurface()).toEqual(ROOF)
    expect(pressedPlanes()).toEqual(['Whole roof'])
    expect(pressedParts()).toEqual(['Roof'])
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('is the whole roof when the side of the active plane is now a gable', () => {
    const treatmentFor = exactTreatments([[EAST, solidTreatment(OWN_COLOR.color, 'matte')]])

    renderSection({
      porch: porchWithGable(samplePorch(), 'east'),
      store: activeStore(EAST),
      treatmentFor,
    })

    expect(planeLabels()).toEqual(['Whole roof', 'South plane', 'West plane'])
    expect(pressedPlanes()).toEqual(['Whole roof'])
    expect(sameAsTheRoof()).not.toBeInTheDocument()
  })
})

const ROOF_SURFACES: [string, Porch, SurfaceRef][] = [
  ['South plane', samplePorch(), SOUTH],
  ['South plane (upper)', profiledPorch(UPPER_PROFILE), UPPER_SOUTH],
  ['Roof deck', profiledPorch(FLAT_TOP_PROFILE), ROOF_DECK],
]

describe('the finish of one plane of a porch roof', () => {
  it.each(ROOF_SURFACES)(
    'is that of the whole roof on the %s with none of its own',
    (label, porch, surface) => {
      const treatmentFor = exactTreatments([[ROOF, solidTreatment(ROOF_COLOR.color, 'satin')]])

      renderSection({ porch, store: activeStore(surface), treatmentFor })

      expect(pressedPlanes()).toEqual([label])
      expect(swatch(ROOF_COLOR)).toHaveAttribute('aria-pressed', 'true')
      const sheen = screen.getByRole('group', { name: 'Finish' })
      expect(within(sheen).getByRole('radio', { name: 'Satin' })).toBeChecked()
      expect(sameAsTheRoof()).not.toBeInTheDocument()
    },
  )

  it.each(ROOF_SURFACES)(
    'is its own on the %s, until Same as the roof clears it',
    async (_label, porch, surface) => {
      const user = userEvent.setup()
      const dispatch = vi.fn()
      const treatmentFor = exactTreatments([
        [ROOF, solidTreatment(ROOF_COLOR.color, 'satin')],
        [surface, solidTreatment(OWN_COLOR.color, 'gloss')],
      ])
      renderSection({ porch, store: activeStore(surface), dispatch, treatmentFor })

      expect(swatch(OWN_COLOR)).toHaveAttribute('aria-pressed', 'true')
      await user.click(screen.getByRole('button', { name: 'Same as the roof' }))

      expectOneCommand(dispatch, clearSurfacePaint(surface))
    },
  )

  it('takes a new color on the chosen plane and on no other', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn()
    renderSection({ store: activeStore(SOUTH), dispatch })

    await user.click(swatch(ROOF_COLOR))

    expectOneCommand(dispatch, assignSurfacePaint(SOUTH, ROOF_COLOR.color, 'matte'))
  })

  it('takes a new color on a plane that shows the color of the roof, in the sheen it shows', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn()
    const treatmentFor = exactTreatments([[ROOF, solidTreatment(ROOF_COLOR.color, 'satin')]])
    renderSection({ store: activeStore(SOUTH), dispatch, treatmentFor })

    await user.click(swatch(OWN_COLOR))

    expectOneCommand(dispatch, assignSurfacePaint(SOUTH, OWN_COLOR.color, 'satin'))
  })

  it('takes a new roofing on a plane that shows the roofing of the roof', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn()
    const treatmentFor = exactTreatments([[ROOF, SHINGLES]])
    renderSection({ store: activeStore(SOUTH), dispatch, treatmentFor })

    expect(screen.getByRole('radio', { name: 'Wood shingles' })).toBeChecked()
    await user.click(screen.getByRole('radio', { name: 'Slate' }))

    expectOneCommand(dispatch, assignSurfaceTreatment(SOUTH, SLATE))
  })

  it('has nothing to clear while the whole roof is chosen', () => {
    const treatmentFor = exactTreatments([[ROOF, solidTreatment(ROOF_COLOR.color, 'satin')]])

    renderSection({ store: activeStore(ROOF), treatmentFor })

    expect(pressedPlanes()).toEqual(['Whole roof'])
    expect(sameAsTheRoof()).not.toBeInTheDocument()
  })

  it('is not lent to the ceiling under the roof', () => {
    const treatmentFor = exactTreatments([[ROOF, solidTreatment(ROOF_COLOR.color, 'satin')]])

    renderSection({ store: activeStore(CEILING), treatmentFor })

    expect(swatch(ROOF_COLOR)).toHaveAttribute('aria-pressed', 'false')
  })
})
