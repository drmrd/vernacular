import { describe, expect, it } from 'vitest'
import { southBay } from '../../bay/bay-house-test-support'
import type { PorchSteps } from '../../model/porch'
import type { Project } from '../../model/types'
import { settledFlight, solidMetByFlight } from '../../porch/flight-beside-house'
import {
  BESIDE,
  boxBay,
  cheekWalls,
  contextOf,
  flight,
  house,
  IN_FRONT,
  porchOf,
  SIDE_STEPS,
} from '../../porch/flight-beside-house-test-support'
import { clockwiseForm } from '../../porch/porch-samples-test-support'
import { porchDispatcher, refusalOf } from './porch-commands-test-support'
import {
  besideADeepBay,
  besideTheBay,
  eastFlight,
  movedTo,
  porchOnGround,
  set,
  withPorch,
} from './porch-steps-beside-house-test-support'

/** Runs along the front edge of the porch beside the bay, clear of the house. */
const FRONT = flight('south', 1000, { id: 'front', width: 1000 })

function stepsAfterSetting(project: Project, ...sent: PorchSteps[]) {
  porchDispatcher(project).dispatch(set(...sent))
  return porchOnGround(project).steps
}

/** Fails the test when the arrangement is not the one that its name says. */
function expectInTheWay(project: Project, stored: PorchSteps): void {
  expect(solidMetByFlight(porchOnGround(project), stored, contextOf(project))).toBeDefined()
}

describe('setting porch steps that would run into the house', () => {
  it.each([
    {
      label: 'a new position',
      stored: flight('east', 700),
      change: { position: 1400 },
      place: 1049.93,
    },
    {
      label: 'a new width',
      stored: flight('east', 900, { width: 1000 }),
      change: { width: 1600 },
      place: 849.93,
    },
    {
      label: 'a deeper tread',
      stored: flight('east', 1400, { treadDepth: 180 }),
      change: { treadDepth: 300 },
      place: 969.93,
    },
  ])('moves a flight that $label brings into a bay', ({ stored, change, place }) => {
    const project = besideTheBay(stored, FRONT)
    const sent = { ...stored, ...change }

    const steps = stepsAfterSetting(project, sent, FRONT)

    expect(steps).toEqual([movedTo(sent, place), FRONT])
  })

  it('moves a flight that new cheek walls bring into a bay that hangs', () => {
    const changes = { material: 'stone', cheekWalls: cheekWalls('level', 10) }
    const stored = flight('east', 1400, changes)
    const hanging = house([southBay({ support: 'bracket' })], -1500)
    const project = withPorch(hanging, porchOf([0, 2000, -2075, -75], [stored], 100))
    const sent = { ...stored, cheekWalls: cheekWalls('level', 300) }

    expect(stepsAfterSetting(project, sent)).toEqual([movedTo(sent, 800)])
  })

  it('keeps two changed flights from ending on top of each other', () => {
    const project = besideTheBay(eastFlight('a', 200, 300), eastFlight('b', 600, 300))
    const first = eastFlight('a', 1850, 300)
    const second = eastFlight('b', 1520, 300)

    const steps = stepsAfterSetting(project, first, second)

    expect(steps).toEqual([movedTo(first, 1220), movedTo(second, 920)])
  })

  it('keeps a changed flight clear of an unchanged flight later in the list', () => {
    const later = eastFlight('later', 1200, 300)
    const project = besideTheBay(eastFlight('first', 400, 600), later)
    const sent = eastFlight('first', 1700, 600)

    const steps = stepsAfterSetting(project, sent, later)

    expect(steps).toEqual([movedTo(sent, 750), later])
  })
})

describe('setting porch steps that are stored in the way of the house', () => {
  it.each<{ label: string; change: Partial<PorchSteps> }>([
    { label: 'a new material', change: { material: 'stone' } },
    { label: 'new cheek walls', change: { cheekWalls: cheekWalls('sloped', 300) } },
  ])('leaves the flight where it is with $label', ({ change }) => {
    const project = besideTheBay(SIDE_STEPS)
    expectInTheWay(project, SIDE_STEPS)
    const sent = { ...SIDE_STEPS, ...change }

    expect(stepsAfterSetting(project, sent)).toEqual([sent])
  })

  it.each([
    { label: 'another flight is changed', others: [{ ...FRONT, width: 900 }] },
    { label: 'another flight is removed', others: [] },
  ])('leaves the flight where it is when $label', ({ others }) => {
    const project = besideTheBay(SIDE_STEPS, FRONT)
    expectInTheWay(project, SIDE_STEPS)

    expect(stepsAfterSetting(project, SIDE_STEPS, ...others)).toEqual([SIDE_STEPS, ...others])
  })

  it('leaves the second flight where it is with a new material, after a clear first one', () => {
    const project = besideTheBay(FRONT, SIDE_STEPS)
    expectInTheWay(project, SIDE_STEPS)
    const sent: PorchSteps = { ...SIDE_STEPS, material: 'stone' }

    expect(stepsAfterSetting(project, FRONT, sent)).toEqual([FRONT, sent])
  })

  it('leaves the flight of a porch stored clockwise where it is with a new material', () => {
    // Stored clockwise, the east edge runs from the house, so 600 is 1400 along the wound edge.
    const porch = clockwiseForm(porchOf(BESIDE, [flight('east', 600)]))
    const project = withPorch(house([southBay()]), porch)
    const sent: PorchSteps = { ...SIDE_STEPS, material: 'stone' }

    expect(stepsAfterSetting(project, sent)).toEqual([sent])
  })

  it('moves a narrower flight to the nearest free place', () => {
    const project = besideTheBay(SIDE_STEPS)
    const sent = { ...SIDE_STEPS, width: 1000 }

    expect(stepsAfterSetting(project, sent)).toEqual([movedTo(sent, 1149.93)])
  })

  it('moves to the free place nearest a new position', () => {
    const stored = flight('south', 3000)
    const bay = boxBay({ position: 4000, depth: 1500 })
    const project = withPorch(house([bay]), porchOf(IN_FRONT, [stored]))
    expectInTheWay(project, stored)
    const sent = { ...stored, position: 3100 }

    expect(stepsAfterSetting(project, sent)).toEqual([movedTo(sent, 4575)])
  })
})

describe('setting porch steps stored in the way with no free place on their edge', () => {
  const stored = flight('east', 900)

  function expectNoFreePlace(project: Project, sent: PorchSteps): void {
    const settled = settledFlight(porchOnGround(project), sent, contextOf(project))
    expect(settled.flight).toBeUndefined()
  }

  it.each<{ label: string; change: Partial<PorchSteps> }>([
    { label: 'a narrower, moved flight', change: { width: 1000, position: 800 } },
    { label: 'a moved flight of the same size', change: { position: 800 } },
  ])('stores $label as it was sent', ({ change }) => {
    const project = besideADeepBay(stored)
    const sent = { ...stored, ...change }
    expectNoFreePlace(project, sent)

    expect(stepsAfterSetting(project, sent)).toEqual([sent])
  })

  it.each<{ label: string; change: Partial<PorchSteps>; name: string }>([
    { label: 'a wider flight', change: { width: 1300, position: 800 }, name: 'a bay window' },
    { label: 'a deeper tread', change: { treadDepth: 300 }, name: 'a bay window' },
    { label: 'another edge', change: { edgeId: 'west' }, name: 'a chimney' },
  ])('refuses $label', ({ change, name }) => {
    const project = besideADeepBay(stored)
    const before = structuredClone(project)

    const rejection = refusalOf(porchDispatcher(project), set({ ...stored, ...change }))

    expect(rejection.rule).toBe('porch/steps-in-the-way')
    expect(rejection.message).toBe(
      `The steps would run into ${name}, and this edge has no other place for them`,
    )
    expect(project).toStrictEqual(before)
  })
})
