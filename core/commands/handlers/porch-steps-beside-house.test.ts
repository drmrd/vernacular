import { describe, expect, it } from 'vitest'
import type { PorchSteps } from '../../model/porch'
import type { Project } from '../../model/types'
import {
  boxBay,
  flight,
  house,
  houseWithWing,
  porchOf,
  SIDE_STEPS,
  type PorchSides,
} from '../../porch/flight-beside-house-test-support'
import { porchDispatcher, refusalOf } from './porch-commands-test-support'
import {
  add,
  besideTheBay,
  EAST_STACK,
  eastFlight,
  movedTo,
  porchOnGround,
  set,
  SHALLOW,
  withPorch,
} from './porch-steps-beside-house-test-support'

function inTheWaySentence(name: string): string {
  return `The steps would run into ${name}, and this edge has no other place for them`
}

describe('adding porch steps beside the house', () => {
  it('stores a flight that is clear as it was sent', () => {
    const project = besideTheBay()
    const sent = flight('east', 700)

    porchDispatcher(project).dispatch(add(sent))

    expect(porchOnGround(project).steps).toEqual([sent])
  })

  it('stores a flight that runs into a bay at the nearest place clear of it', () => {
    const project = besideTheBay()

    porchDispatcher(project).dispatch(add(SIDE_STEPS))

    expect(porchOnGround(project).steps).toEqual([movedTo(SIDE_STEPS, 1049.93)])
  })

  it.each<{ name: string; project: Project; sides: PorchSides; sent: PorchSteps }>([
    {
      name: 'a bay window',
      project: house([boxBay({ depth: 900 })]),
      sides: SHALLOW,
      sent: flight('east', 900),
    },
    {
      name: 'a wall of the house',
      project: houseWithWing(),
      sides: [0, 3000, -2075, -75],
      sent: flight('east', 1000),
    },
    {
      name: 'a chimney',
      project: { ...house(), chimneys: [EAST_STACK] },
      sides: SHALLOW,
      sent: flight('east', 900),
    },
  ])('is refused when $name leaves the edge no place', ({ name, project, sides, sent }) => {
    const beside = structuredClone(withPorch(project, porchOf(sides)))
    const before = structuredClone(beside)
    const dispatcher = porchDispatcher(beside)

    const rejection = refusalOf(dispatcher, add(sent))

    expect(rejection.rule).toBe('porch/steps-in-the-way')
    expect(rejection.message).toBe(inTheWaySentence(name))
    expect(beside).toStrictEqual(before)
    expect(dispatcher.history()).toEqual([])
  })
})

describe('the rules that judge porch steps before the house does', () => {
  const standing = eastFlight('standing', 1200, 300)

  it.each([
    {
      label: 'a flight that reaches past its edge',
      sent: eastFlight('new', 1900, 1200),
      rule: 'porch/steps-within-edge',
      message: /^The steps must lie within their edge of the porch$/,
    },
    {
      label: 'a flight on top of another, also in the way of the bay',
      sent: eastFlight('new', 1400, 600),
      rule: 'porch/steps-overlap',
      message: /overlap/i,
    },
  ])('refuse $label with their own sentence', ({ sent, rule, message }) => {
    const project = besideTheBay(standing)
    const before = structuredClone(project)

    const added = refusalOf(porchDispatcher(project), add(sent))
    const setting = refusalOf(porchDispatcher(project), set(standing, sent))

    for (const rejection of [added, setting]) {
      expect(rejection.rule).toBe(rule)
      expect(rejection.message).toMatch(message)
    }
    expect(project).toStrictEqual(before)
  })
})

describe('the history of porch steps that moved clear of the house', () => {
  it('holds one entry, and one undo gives back the flight and its place', () => {
    const project = besideTheBay(flight('east', 700))
    const before = structuredClone(porchOnGround(project))
    const dispatcher = porchDispatcher(project)
    const sent = flight('east', 1400, { treadDepth: 300 })

    dispatcher.dispatch(set(sent))

    expect(porchOnGround(project).steps).toEqual([movedTo(sent, 969.93)])
    expect(dispatcher.history()).toHaveLength(1)

    dispatcher.undo()

    expect(porchOnGround(project)).toStrictEqual(before)
  })
})
