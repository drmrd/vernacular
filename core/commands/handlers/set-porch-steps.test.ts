import { describe, expect, it } from 'vitest'
import type { Porch, PorchSteps } from '../../model/porch'
import type { Project } from '../../model/types'
import { samplePorch } from '../../porch/porch-samples-test-support'
import { SET_PORCH_STEPS, removePorch, setPorchOutline, setPorchSteps } from './porch-commands'
import {
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
  clockwiseSampleOutline,
  groundPorches,
  porchDispatcher,
  projectWithPorches,
  refusalOf,
} from './porch-commands-test-support'

const EXTENSIONS = { houseNote: 'kept' }
const DRAG_POSITIONS = [2000, 2500, 3000, 3500, 4000]
const FLIGHT_WIDTH_MM = 1200
const TREAD_DEPTH_MM = 280

function flight(overrides: Partial<PorchSteps> = {}): PorchSteps {
  return {
    id: 'back-steps',
    edgeId: 'east',
    position: 1200,
    width: FLIGHT_WIDTH_MM,
    treadDepth: TREAD_DEPTH_MM,
    ...overrides,
  }
}

/** The south flight at another place along its edge, as a drag leaves it. */
function draggedTo(position: number): PorchSteps[] {
  return [flight({ id: 'front-steps', edgeId: 'south', position })]
}

/** A porch with a name, a ledger tie, and extensions, so an edit can show what else stays. */
function namedPorch(id: string): Porch {
  return samplePorch({ id, name: 'Front porch', wallTie: 'ledger', extensions: EXTENSIONS })
}

function porchOnGround(project: Project, id = 'porch-sample'): Porch | undefined {
  return groundPorches(project)?.find((porch) => porch.id === id)
}

describe('setPorchSteps', () => {
  it('carries its type, its description, and the floor, porch, and steps it was given', () => {
    const steps = [flight()]

    const command = setPorchSteps(GROUND_FLOOR_ID, 'porch-sample', steps)

    expect(command.type).toBe(SET_PORCH_STEPS)
    expect(command.type).toBe('floor/set-porch-steps')
    expect(command.params).toEqual({
      floorId: GROUND_FLOOR_ID,
      porchId: 'porch-sample',
      steps,
    })
    expect(command.description).toBe('Set porch steps')
  })

  it('replaces the list of steps and keeps everything else on the porch', () => {
    const porch = namedPorch('porch-sample')
    const project = projectWithPorches({ ground: [porch] })
    const steps = [flight(), flight({ id: 'side-steps', edgeId: 'west' })]

    porchDispatcher(project).dispatch(setPorchSteps(GROUND_FLOOR_ID, 'porch-sample', steps))

    expect(porchOnGround(project)).toEqual({ ...porch, steps })
  })

  it('leaves a porch with an empty list of steps for an empty list', () => {
    const project = projectWithPorches({ ground: [samplePorch()] })

    porchDispatcher(project).dispatch(setPorchSteps(GROUND_FLOOR_ID, 'porch-sample', []))

    expect(porchOnGround(project)?.steps).toEqual([])
  })

  it('leaves the other porches of the floor and the other floor as they were', () => {
    const other = samplePorch({ id: 'porch-other' })
    const project = projectWithPorches({ ground: [samplePorch(), other] })
    const upperBefore = project.floors[1]

    porchDispatcher(project).dispatch(setPorchSteps(GROUND_FLOOR_ID, 'porch-sample', [flight()]))

    expect(porchOnGround(project, 'porch-other')).toBe(other)
    expect(project.floors[1]).toBe(upperBefore)
  })

  it('takes back the old steps with one undo and restores the new ones with one redo', () => {
    const porch = namedPorch('porch-sample')
    const project = projectWithPorches({ ground: [porch] })
    const dispatcher = porchDispatcher(project)
    const steps = [flight()]
    dispatcher.dispatch(setPorchSteps(GROUND_FLOOR_ID, 'porch-sample', steps))

    dispatcher.undo()
    expect(porchOnGround(project)).toStrictEqual(porch)

    dispatcher.redo()
    expect(porchOnGround(project)).toStrictEqual({ ...porch, steps })
  })
})

describe('setPorchSteps on a porch stored clockwise', () => {
  // The format reads a clockwise outline as the same loop wound counterclockwise, so a caller
  // that reads the porch that way measures each position along the wound edges.
  it('stores a flight at the position measured along the counterclockwise-wound edge', () => {
    const POSITION_ALONG_WOUND_EDGE_MM = 1000
    const porch = samplePorch({ outline: clockwiseSampleOutline(), steps: [] })
    const project = projectWithPorches({ ground: [porch] })
    const steps = draggedTo(POSITION_ALONG_WOUND_EDGE_MM)

    porchDispatcher(project).dispatch(setPorchSteps(GROUND_FLOOR_ID, 'porch-sample', steps))

    expect(porchOnGround(project)).toEqual({ ...porch, outline: samplePorch().outline, steps })
  })
})

describe('setPorchSteps as one undo step for a drag', () => {
  it('undoes five commands in a row for one porch back to the first steps', () => {
    const porch = samplePorch()
    const project = projectWithPorches({ ground: [porch] })
    const dispatcher = porchDispatcher(project)

    for (const position of DRAG_POSITIONS) {
      dispatcher.dispatch(setPorchSteps(GROUND_FLOOR_ID, 'porch-sample', draggedTo(position)))
    }
    expect(porchOnGround(project)?.steps).toEqual(draggedTo(DRAG_POSITIONS.at(-1) ?? 0))

    dispatcher.undo()
    expect(porchOnGround(project)).toStrictEqual(porch)

    dispatcher.redo()
    expect(porchOnGround(project)?.steps).toEqual(draggedTo(DRAG_POSITIONS.at(-1) ?? 0))
  })

  it('starts a new step for a command on another porch', () => {
    const project = projectWithPorches({
      ground: [samplePorch(), samplePorch({ id: 'porch-other' })],
    })
    const dispatcher = porchDispatcher(project)
    dispatcher.dispatch(setPorchSteps(GROUND_FLOOR_ID, 'porch-sample', draggedTo(2000)))
    dispatcher.dispatch(setPorchSteps(GROUND_FLOOR_ID, 'porch-other', draggedTo(2000)))

    dispatcher.undo()

    expect(porchOnGround(project)?.steps).toEqual(draggedTo(2000))
    expect(porchOnGround(project, 'porch-other')).toEqual(samplePorch({ id: 'porch-other' }))
  })

  // Dispatch cannot build this document, because porch ids share one namespace across the
  // building. A loaded file can, and only this test catches a coalescer that drops the floor id.
  it('starts a new step for a porch with the same id on another floor', () => {
    const project = projectWithPorches({ ground: [samplePorch()], upper: [samplePorch()] })
    const dispatcher = porchDispatcher(project)
    dispatcher.dispatch(setPorchSteps(GROUND_FLOOR_ID, 'porch-sample', draggedTo(2000)))
    dispatcher.dispatch(setPorchSteps(UPPER_FLOOR_ID, 'porch-sample', draggedTo(2000)))

    dispatcher.undo()

    expect(porchOnGround(project)?.steps).toEqual(draggedTo(2000))
    expect(project.floors[1]?.porches).toEqual([samplePorch()])
  })

  it('starts a new step after a command of another type in between', () => {
    const project = projectWithPorches({
      ground: [samplePorch(), samplePorch({ id: 'porch-other' })],
    })
    const dispatcher = porchDispatcher(project)
    dispatcher.dispatch(setPorchSteps(GROUND_FLOOR_ID, 'porch-sample', draggedTo(2000)))
    dispatcher.dispatch(removePorch(GROUND_FLOOR_ID, 'porch-other'))
    dispatcher.dispatch(setPorchSteps(GROUND_FLOOR_ID, 'porch-sample', draggedTo(3000)))

    dispatcher.undo()

    expect(porchOnGround(project)?.steps).toEqual(draggedTo(2000))
  })

  it('does not merge with a command of another type that names the same floor and porch', () => {
    const edit = setPorchSteps(GROUND_FLOOR_ID, 'porch-sample', draggedTo(2000))

    expect(edit.coalesceWith?.(removePorch(GROUND_FLOOR_ID, 'porch-sample'))).toBeNull()
    expect(
      edit.coalesceWith?.(setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', samplePorch().outline)),
    ).toBeNull()
  })
})

describe('setPorchSteps when the steps do not fit', () => {
  it.each([
    {
      label: 'a flight on the attached edge',
      steps: [flight({ edgeId: 'north' })],
      rule: 'porch/steps-open-edge',
      message: /attached/i,
    },
    {
      label: 'a flight that starts before its edge',
      steps: [flight({ edgeId: 'south', position: 500 })],
      rule: 'porch/steps-within-edge',
      message: /lie within edge/i,
    },
    {
      label: 'a flight that runs past the end of its edge',
      steps: [flight({ edgeId: 'south', position: 5800 })],
      rule: 'porch/steps-within-edge',
      message: /lie within edge/i,
    },
  ])('rejects and changes nothing for $label', ({ steps, rule, message }) => {
    const project = projectWithPorches({ ground: [samplePorch()] })
    const before = structuredClone(project)

    const rejection = refusalOf(
      porchDispatcher(project),
      setPorchSteps(GROUND_FLOOR_ID, 'porch-sample', steps),
    )

    expect(rejection.rule).toBe(rule)
    expect(rejection.message).toMatch(message)
    expect(project).toStrictEqual(before)
  })

  it.each([
    {
      label: 'a floor id that does not exist',
      floorId: 'floor-missing',
      porchId: 'porch-sample',
      rule: 'floor/missing',
      message: /Floor floor-missing does not exist/,
    },
    {
      label: 'a porch id that is not on the floor',
      floorId: GROUND_FLOOR_ID,
      porchId: 'p9',
      rule: 'porch/not-on-floor',
      message: /Porch p9 is not on floor/,
    },
    {
      label: 'a porch id that is on another floor',
      floorId: UPPER_FLOOR_ID,
      porchId: 'porch-sample',
      rule: 'porch/not-on-floor',
      message: /Porch porch-sample is not on floor/,
    },
  ])('rejects and changes nothing for $label', ({ floorId, porchId, rule, message }) => {
    const project = projectWithPorches({ ground: [samplePorch()] })
    const before = structuredClone(project)

    const rejection = refusalOf(
      porchDispatcher(project),
      setPorchSteps(floorId, porchId, [flight()]),
    )

    expect(rejection.rule).toBe(rule)
    expect(rejection.message).toMatch(message)
    expect(project).toStrictEqual(before)
  })
})
