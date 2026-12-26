import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  removeRoof,
  twoPlaneRoofPresetFor,
  type Project,
  type Roof,
  type RoofEdgeKind,
} from '../../../core'
import { hip, withSides } from '../../../core/roof/ends-joining-another-roof-test-support'
import { legARoof, legBRoof } from '../../../core/roof/joined-roof-samples-test-support'
import { TERNE_GUTTER } from './roof-gutter-inspector-test-support'
import {
  UPPER_FLOOR_ID,
  chooseForm,
  formLabels,
  pressedForms,
  renderRoofInspector,
  storedRoof,
} from './roof-inspector-two-plane-test-support'

afterEach(cleanup)

// The sides of each roof, in south, east, north, west order. The wing of the L joins on its south.
const FOUR_EAVES: RoofEdgeKind[] = ['eave', 'eave', 'eave', 'eave']
const GABLE_ON_FREE_END: RoofEdgeKind[] = ['eave', 'eave', 'gable', 'eave']
const GABLES_ON_BOTH_ENDS: RoofEdgeKind[] = ['gable', 'eave', 'gable', 'eave']
const GABLES_ON_EAST_AND_WEST: RoofEdgeKind[] = ['eave', 'gable', 'eave', 'gable']
const GABLE_ON_THREE_SIDES: RoofEdgeKind[] = ['gable', 'eave', 'gable', 'gable']

const STEEP_PITCH = 1.5
const STEEP_PROFILE = { breaks: [{ height: 1000, pitchAbove: 0.25 }] }

function wingWith(kinds: Parameters<typeof withSides>[1]): Roof {
  return withSides(legBRoof(), kinds)
}

/** The wing of the L, beside the larger body it runs into. */
function renderWing(wing = legBRoof()) {
  return renderRoofInspector(wing, { otherRoofs: [legARoof()] })
}

function barWith(kinds: Parameters<typeof withSides>[1]): Roof {
  return withSides(hip('bar', [0, 4000, 14000, 8000]), kinds)
}

function wingsOfH(): Roof[] {
  return [hip('west-wing', [0, 0, 5000, 12000]), hip('east-wing', [9000, 0, 14000, 12000])]
}

/** The bar of an H, both of whose ends run into a wing. */
function renderBarOfH(kinds: Parameters<typeof withSides>[1] = {}) {
  return renderRoofInspector(barWith(kinds), { otherRoofs: wingsOfH() })
}

/**
 * The bar with gables on its east and west ends and a third roof across its south side. Three sides
 * join, so both gables stand on joined ends and the gable form is still offered with a north gable.
 */
function renderBarJoinedOnThreeSides(values: Partial<Roof> = {}) {
  const bar = { ...barWith({ east: 'gable', west: 'gable' }), ...values }
  const southRange = hip('south-range', [0, -4000, 14000, 5000])
  return renderRoofInspector(bar, { otherRoofs: [...wingsOfH(), southRange] })
}

function storedKinds(project: Project): RoofEdgeKind[] {
  return (storedRoof(project)?.outline ?? []).map((edge) => edge.kind)
}

async function turnRidge() {
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Turn ridge' }))
}

function expectPressed(form: string) {
  expect(pressedForms()).toEqual([form])
  expect(screen.queryByText('Mixed')).not.toBeInTheDocument()
}

describe('Roof inspector form buttons on a roof that runs into another roof', () => {
  it('gables only the free end of the wing, in one undo step', async () => {
    const { session } = renderWing()

    await chooseForm('Gable')

    expect(storedKinds(session.getProject())).toEqual(GABLE_ON_FREE_END)
    expectPressed('Gable')
    act(() => session.undo())
    expect(storedKinds(session.getProject())).toEqual(FOUR_EAVES)
    expect(session.canUndo()).toBe(false)
  })

  it('gables both ends of the larger body, which the wing runs into', async () => {
    const { session } = renderRoofInspector(legARoof(), { otherRoofs: [legBRoof()] })

    await chooseForm('Gable')

    expect(storedKinds(session.getProject())).toEqual(GABLES_ON_EAST_AND_WEST)
    expectPressed('Gable')
  })

  it('gives the wing a gambrel on its free end only', async () => {
    const { session } = renderWing()

    await chooseForm('Gambrel')

    expect(storedKinds(session.getProject())).toEqual(GABLE_ON_FREE_END)
    expect(storedRoof(session.getProject())?.profile).toEqual(
      twoPlaneRoofPresetFor('edwardian', 'gambrel').profile,
    )
    expectPressed('Gambrel')
  })

  it('keeps a box gutter on the joined eave through the gable form', async () => {
    const wing = legBRoof()
    const outline = wing.outline.map((edge) =>
      edge.id === 'south' ? { ...edge, gutter: TERNE_GUTTER } : edge,
    )
    const { session } = renderWing({ ...wing, outline })

    await chooseForm('Gable')

    expect(storedKinds(session.getProject())).toEqual(GABLE_ON_FREE_END)
    expect(storedRoof(session.getProject())?.outline[0]?.gutter).toEqual(TERNE_GUTTER)
  })

  it('reads the form again when the roof the wing runs into is removed', () => {
    const { session } = renderWing(wingWith({ north: 'gable' }))
    expectPressed('Gable')

    act(() => session.dispatch(removeRoof(UPPER_FLOOR_ID, legARoof().id)))

    expect(pressedForms()).toEqual([])
    expect(screen.getByText('Mixed')).toBeInTheDocument()
  })
})

describe('Roof inspector ridge turn on a roof that runs into another roof', () => {
  it('turns the ridge of the wing without a gable on the joined end, and back', async () => {
    const { session } = renderWing(wingWith({ north: 'gable' }))

    await turnRidge()
    expect(storedKinds(session.getProject())).toEqual(GABLES_ON_EAST_AND_WEST)
    await turnRidge()

    expect(storedKinds(session.getProject())).toEqual(GABLE_ON_FREE_END)
  })
})

describe('Roof inspector of a roof that runs into another roof at both ends', () => {
  it('offers no gable form', () => {
    renderBarOfH()

    expect(formLabels()).toEqual(['Hip', 'Mansard', 'Shed'])
  })

  it('says "Mixed" for two stored gables and can make the roof a hip again', async () => {
    const { session } = renderBarOfH({ east: 'gable', west: 'gable' })

    expect(formLabels()).toEqual(['Hip', 'Mansard', 'Shed'])
    expect(pressedForms()).toEqual([])
    expect(screen.getByText('Mixed')).toBeInTheDocument()
    await chooseForm('Hip')

    expect(storedKinds(session.getProject())).toEqual(FOUR_EAVES)
    expectPressed('Hip')
  })
})

describe('Roof inspector press on the form a wing already shows', () => {
  it('leaves a stray gable on the joined end until the press', () => {
    const { session } = renderWing(wingWith({ south: 'gable', north: 'gable' }))

    expectPressed('Gable')
    expect(storedKinds(session.getProject())).toEqual(GABLES_ON_BOTH_ENDS)
    expect(session.canUndo()).toBe(false)
  })

  it('makes the joined end an eave in one undo step, and nothing on a second press', async () => {
    const { session } = renderWing(wingWith({ south: 'gable', north: 'gable' }))

    await chooseForm('Gable')
    expect(storedKinds(session.getProject())).toEqual(GABLE_ON_FREE_END)
    expectPressed('Gable')
    await chooseForm('Gable')
    act(() => session.undo())

    expect(storedKinds(session.getProject())).toEqual(GABLES_ON_BOTH_ENDS)
    expect(session.canUndo()).toBe(false)
  })

  it('keeps the pitch and the profile of a gambrel', async () => {
    const stray = wingWith({ south: 'gable', north: 'gable' })
    const { session } = renderWing({ ...stray, pitch: STEEP_PITCH, profile: STEEP_PROFILE })

    await chooseForm('Gambrel')

    const stored = storedRoof(session.getProject())
    expect(storedKinds(session.getProject())).toEqual(GABLE_ON_FREE_END)
    expect(stored?.pitch).toBe(STEEP_PITCH)
    expect(stored?.profile).toEqual(STEEP_PROFILE)
  })

  it('leaves gables that are not on the joined end', async () => {
    const { session } = renderWing(wingWith({ east: 'gable', west: 'gable' }))

    await chooseForm('Gable')

    expect(storedKinds(session.getProject())).toEqual(GABLES_ON_EAST_AND_WEST)
    expect(session.canUndo()).toBe(false)
  })

  it('leaves a shed with a gable on the joined end as it is on a press on "Shed"', async () => {
    const shed = wingWith({ south: 'gable', north: 'gable', west: 'gable' })
    const { session } = renderWing(shed)
    expectPressed('Shed')

    await chooseForm('Shed')

    expect(storedKinds(session.getProject())).toEqual(GABLE_ON_THREE_SIDES)
    expect(session.canUndo()).toBe(false)
  })
})

describe('Roof inspector press on the form of a roof whose gables all stand on joined ends', () => {
  it('moves the gable to the free end on a press on "Gable", in one undo step', async () => {
    const { session } = renderBarJoinedOnThreeSides()
    expectPressed('Gable')

    await chooseForm('Gable')

    expect(storedKinds(session.getProject())).toEqual(GABLE_ON_FREE_END)
    expectPressed('Gable')
    act(() => session.undo())
    expect(storedKinds(session.getProject())).toEqual(GABLES_ON_EAST_AND_WEST)
    expect(session.canUndo()).toBe(false)
  })

  it('moves the gable of a gambrel to the free end and keeps its pitch and profile', async () => {
    const { session } = renderBarJoinedOnThreeSides({ pitch: STEEP_PITCH, profile: STEEP_PROFILE })
    expectPressed('Gambrel')

    await chooseForm('Gambrel')

    const stored = storedRoof(session.getProject())
    expect(storedKinds(session.getProject())).toEqual(GABLE_ON_FREE_END)
    expect(stored?.pitch).toBe(STEEP_PITCH)
    expect(stored?.profile).toEqual(STEEP_PROFILE)
    expectPressed('Gambrel')
    act(() => session.undo())
    expect(session.canUndo()).toBe(false)
  })

  it('moves the gables of a short link between two wings to both of its free sides', async () => {
    const link = withSides(hip('link', [4000, 2000, 10000, 10000]), {
      east: 'gable',
      west: 'gable',
    })
    const { session } = renderRoofInspector(link, { otherRoofs: wingsOfH() })
    expectPressed('Gable')

    await chooseForm('Gable')

    expect(storedKinds(session.getProject())).toEqual(GABLES_ON_BOTH_ENDS)
    expectPressed('Gable')
    act(() => session.undo())
    expect(storedKinds(session.getProject())).toEqual(GABLES_ON_EAST_AND_WEST)
    expect(session.canUndo()).toBe(false)
  })
})
