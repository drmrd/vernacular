import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  assignSurfacePaint,
  porchFlightSurface,
  solidTreatment,
  type Porch,
  type SurfaceRef,
} from '../../../core'
import {
  porchWithFlightsOnTwoSides,
  porchWithGable,
  porchWithoutRailing,
  porchWithoutRoof,
  samplePorch,
  stoop,
} from '../../../core/porch/porch-samples-test-support'
import { expectInOrder } from '../../plan/document-order-test-support'
import { distinctSwatches } from '../chimney/chimney-inspector-test-support'
import { exactTreatments } from '../roof/roof-finish-section-two-plane-test-support'
import {
  activeStore,
  clearButton,
  expectOneCommand,
  flightButton,
  flightLabels,
  partButton,
  planeButton,
  planeLabels,
  pressedFlights,
  pressedParts,
  pressedPlanes,
  renderSection,
  swatch,
} from './porch-finish-section-test-support'

afterEach(cleanup)

const HINT = 'The part you chose is not drawn now. Choose another one.'
const porchId = 'porch-sample'
const [CHOSEN, STORED] = distinctSwatches()
const DECK: SurfaceRef = { kind: 'porch-floor', porchId }
const COLUMNS: SurfaceRef = { kind: 'porch-part', porchId, part: 'columns' }
const RAILING: SurfaceRef = { kind: 'porch-part', porchId, part: 'railing' }
const TRIM: SurfaceRef = { kind: 'porch-part', porchId, part: 'trim' }
const STEPS: SurfaceRef = { kind: 'porch-part', porchId, part: 'steps' }
const LINING: SurfaceRef = { kind: 'porch-gutter', porchId }
const ROOF: SurfaceRef = { kind: 'porch-roof', porchId }
const SOUTH_PLANE: SurfaceRef = { kind: 'porch-roof', porchId, edgeId: 'south' }
const EAST_PLANE: SurfaceRef = { kind: 'porch-roof', porchId, edgeId: 'east' }
const ROOF_DECK: SurfaceRef = { kind: 'porch-roof-deck', porchId }
const FRONT_FLIGHT = porchFlightSurface(porchId, 'front-steps')
const EAST_FLIGHT = porchFlightSurface(porchId, 'side-steps')
const REMOVED_FLIGHT = porchFlightSurface(porchId, 'back-steps')
const masonryStoop: Porch = { ...stoop(), deckMaterial: 'masonry' }

/** Renders the section with the missing surface active and with a finish stored on it. */
function renderChosen(porch: Porch, missing: SurfaceRef, dispatch = vi.fn()) {
  const store = activeStore(missing)
  const treatmentFor = exactTreatments([[missing, solidTreatment(STORED.color, 'satin')]])
  renderSection({ porch, store, dispatch, treatmentFor })
  return store
}

function expectHintInPlaceOfTheControls() {
  const hint = screen.getByRole('status')
  expect(hint).toHaveTextContent(HINT)
  expect(hint).toHaveClass('finish-section__hint')
  for (const named of distinctSwatches()) {
    expect(screen.queryByRole('button', { name: named.name })).not.toBeInTheDocument()
  }
  for (const name of ['Finish', 'Deck pattern', 'Roofing']) {
    expect(screen.queryByRole('group', { name })).not.toBeInTheDocument()
  }
  expect(clearButton()).not.toBeInTheDocument()
}

describe('the Finish section of a porch whose chosen part is not drawn', () => {
  it.each<[string, Porch, SurfaceRef]>([
    ['the railing of a porch with none', porchWithoutRailing(), RAILING],
    ['the trim of a masonry stoop', masonryStoop, TRIM],
    ['the lining after the last gutter is gone', samplePorch(), LINING],
    ['a roof plane of a porch with no roof', porchWithoutRoof(), SOUTH_PLANE],
    ['a flight of a porch with no steps', samplePorch({ steps: [] }), FRONT_FLIGHT],
  ])('presses no part and edits nothing for %s', (_missing, porch, surface) => {
    renderChosen(porch, surface)

    expect(pressedParts()).toEqual([])
    expectHintInPlaceOfTheControls()
  })

  it.each([
    {
      missing: 'the plane of a side that is now a gable',
      porch: porchWithGable(samplePorch(), 'east'),
      surface: EAST_PLANE,
      planes: ['Whole roof', 'South plane', 'West plane'],
    },
    {
      missing: 'the roof deck of a roof with no flat top',
      porch: samplePorch(),
      surface: ROOF_DECK,
      planes: ['Whole roof', 'South plane', 'East plane', 'West plane'],
    },
  ])('keeps Roof pressed, with no plane, for $missing', ({ porch, surface, planes }) => {
    renderChosen(porch, surface)

    expect(pressedParts()).toEqual(['Roof'])
    expect(planeLabels()).toEqual(planes)
    expect(pressedPlanes()).toEqual([])
    expectHintInPlaceOfTheControls()
  })

  it.each<[string, Porch, string[]]>([
    ['one flight left', samplePorch(), ['All steps', 'South steps']],
    ['two flights left', porchWithFlightsOnTwoSides(), ['All steps', 'South steps', 'East steps']],
  ])(
    'keeps Steps pressed, with no flight, for a removed flight with %s',
    (_left, porch, flights) => {
      renderChosen(porch, REMOVED_FLIGHT)

      expect(pressedParts()).toEqual(['Steps'])
      expect(flightLabels()).toEqual(flights)
      expect(pressedFlights()).toEqual([])
      expectHintInPlaceOfTheControls()
    },
  )
})

describe('a press after the chosen part of a porch is gone', () => {
  it.each([
    {
      name: 'Columns',
      porch: porchWithoutRailing(),
      missing: RAILING,
      button: () => partButton('Columns'),
      target: COLUMNS,
    },
    {
      name: 'Whole roof',
      porch: porchWithGable(samplePorch(), 'east'),
      missing: EAST_PLANE,
      button: () => planeButton('Whole roof'),
      target: ROOF,
    },
    {
      name: 'All steps',
      porch: samplePorch(),
      missing: REMOVED_FLIGHT,
      button: () => flightButton('All steps'),
      target: STEPS,
    },
  ])('on $name edits that part', async ({ porch, missing, button, target }) => {
    const user = userEvent.setup()
    const dispatch = vi.fn()
    const store = renderChosen(porch, missing, dispatch)

    expect(screen.queryByText(HINT)).toBeInTheDocument()
    await user.click(button())

    expect(store.getActiveSurface()).toEqual(target)
    expect(screen.queryByText(HINT)).not.toBeInTheDocument()
    await user.click(swatch(CHOSEN))
    expectOneCommand(dispatch, assignSurfacePaint(target, CHOSEN.color, 'matte'))
  })
})

describe('the status line of the Finish section of a porch', () => {
  it('is one line that stays and speaks only while the chosen part is not drawn', async () => {
    const user = userEvent.setup()
    const store = activeStore(COLUMNS)
    renderSection({ store })
    const line = screen.getByRole('status')
    expect(line).toHaveTextContent(/^$/)

    act(() => store.select(REMOVED_FLIGHT))
    expect(line).toHaveTextContent(HINT)
    await user.click(partButton('Columns'))

    expect(line).toHaveTextContent(/^$/)
    expect(screen.getAllByRole('status')).toEqual([line])
  })

  it('is between the choices of the part and the controls', () => {
    renderSection({ porch: porchWithFlightsOnTwoSides(), store: activeStore(STEPS) })

    expectInOrder([
      partButton('Steps'),
      flightButton('All steps'),
      screen.getByRole('status'),
      swatch(CHOSEN),
    ])
  })
})

describe('the Finish section of a porch with no missing part', () => {
  it.each([
    { active: 'the columns', porch: samplePorch(), surface: COLUMNS, part: 'Columns' },
    { active: 'a roof plane', porch: samplePorch(), surface: SOUTH_PLANE, part: 'Roof' },
    {
      active: 'one flight',
      porch: porchWithFlightsOnTwoSides(),
      surface: EAST_FLIGHT,
      part: 'Steps',
    },
    { active: 'no surface', porch: samplePorch(), surface: undefined, part: 'Deck' },
    {
      active: 'the columns of another porch',
      porch: samplePorch(),
      surface: { kind: 'porch-part', porchId: 'another-porch', part: 'columns' } as SurfaceRef,
      part: 'Deck',
    },
    {
      active: 'a house roof plane',
      porch: samplePorch(),
      surface: { kind: 'roof-plane', roofId: 'roof-sample' } as SurfaceRef,
      part: 'Deck',
    },
  ])('shows its controls and no hint with $active active', ({ porch, surface, part }) => {
    renderSection({ porch, store: activeStore(surface) })

    expect(pressedParts()).toEqual([part])
    expect(swatch(CHOSEN)).toBeInTheDocument()
    expect(screen.queryByText(HINT)).not.toBeInTheDocument()
  })
})

describe('the Finish section of a porch that draws nothing', () => {
  it.each<[string, SurfaceRef]>([
    ['deck', DECK],
    ['railing', RAILING],
  ])('is not there for a porch that draws nothing, with its %s active', (_part, active) => {
    const porch = samplePorch()

    const { container } = renderSection({
      porch: { ...porch, railing: { ...porch.railing, height: 0 } },
      store: activeStore(active),
    })

    expect(container).toBeEmptyDOMElement()
  })
})
