import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import { solidTreatment, surfaceKey } from '../../model/paint'
import type { Porch, PorchSteps } from '../../model/porch'
import type { Project } from '../../model/types'
import { samplePorch } from '../../porch/porch-samples-test-support'
import { porchFlightSurface, porchPartSurface } from '../../scene/porch-node-id'
import {
  ADD_PORCH_STEPS,
  REMOVE_PORCH_STEPS,
  addPorchSteps,
  removePorchSteps,
  setPorchSteps,
} from './porch-commands'
import {
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
  groundPorches,
  porchDispatcher,
  projectWithPorches,
  refusalOf,
} from './porch-commands-test-support'

const EXTENSIONS = { houseNote: 'kept' }
const FLIGHT_WIDTH_MM = 1200
const TREAD_DEPTH_MM = 280
const FLIGHT_POSITION_MM = 1200

function flight(overrides: Partial<PorchSteps> = {}): PorchSteps {
  return {
    id: 'back-steps',
    edgeId: 'east',
    position: FLIGHT_POSITION_MM,
    width: FLIGHT_WIDTH_MM,
    treadDepth: TREAD_DEPTH_MM,
    ...overrides,
  }
}

/** The sample porch with three flights, on the south, east, and west edges, in that order. */
function porchWithThreeFlights(): Porch {
  const [front] = samplePorch().steps
  if (!front) throw new Error('The sample porch has a flight')
  return samplePorch({
    name: 'Front porch',
    extensions: EXTENSIONS,
    steps: [front, flight(), flight({ id: 'side-steps', edgeId: 'west' })],
  })
}

function porchOnGround(project: Project): Porch | undefined {
  return groundPorches(project)?.find((porch) => porch.id === 'porch-sample')
}

describe('addPorchSteps', () => {
  it('adds the flight after the flights the porch has', () => {
    const porch = samplePorch({ name: 'Front porch', extensions: EXTENSIONS })
    const project = projectWithPorches({ ground: [porch] })
    const added = flight()

    porchDispatcher(project).dispatch(addPorchSteps(GROUND_FLOOR_ID, 'porch-sample', added))

    expect(porchOnGround(project)).toEqual({ ...porch, steps: [...porch.steps, added] })
  })

  it('undoes two adds in a row one at a time', () => {
    const porch = samplePorch()
    const project = projectWithPorches({ ground: [porch] })
    const dispatcher = porchDispatcher(project)
    const east = flight()
    const west = flight({ id: 'side-steps', edgeId: 'west' })
    dispatcher.dispatch(addPorchSteps(GROUND_FLOOR_ID, 'porch-sample', east))
    dispatcher.dispatch(addPorchSteps(GROUND_FLOOR_ID, 'porch-sample', west))
    expect(porchOnGround(project)?.steps).toEqual([...porch.steps, east, west])

    dispatcher.undo()
    expect(porchOnGround(project)?.steps).toEqual([...porch.steps, east])

    dispatcher.undo()
    expect(porchOnGround(project)).toStrictEqual(porch)
  })

  it('refuses a flight whose id the porch already has and leaves the document as it was', () => {
    const project = projectWithPorches({ ground: [samplePorch()] })
    const before = structuredClone(project)

    const rejection = refusalOf(
      porchDispatcher(project),
      addPorchSteps(GROUND_FLOOR_ID, 'porch-sample', flight({ id: 'front-steps' })),
    )

    expect(rejection.rule).toBe('porch/steps-id-taken')
    expect(rejection.message).toBe('Porch porch-sample already has steps front-steps')
    expect(project).toStrictEqual(before)
  })

  it('refuses a flight with the id of one of two flights the porch has', () => {
    const [front] = samplePorch().steps
    const side = flight({ id: 'side-steps', edgeId: 'west' })
    const project = projectWithPorches({
      ground: [samplePorch({ steps: [front as PorchSteps, side] })],
    })
    const before = structuredClone(project)

    const rejection = refusalOf(
      porchDispatcher(project),
      addPorchSteps(GROUND_FLOOR_ID, 'porch-sample', flight({ id: 'side-steps', edgeId: 'east' })),
    )

    expect(rejection.rule).toBe('porch/steps-id-taken')
    expect(rejection.message).toBe('Porch porch-sample already has steps side-steps')
    expect(project).toStrictEqual(before)
  })

  it('refuses a flight on top of another and leaves the document as it was', () => {
    const [front] = samplePorch().steps
    const project = projectWithPorches({ ground: [samplePorch()] })
    const before = structuredClone(project)

    const rejection = refusalOf(
      porchDispatcher(project),
      addPorchSteps(
        GROUND_FLOOR_ID,
        'porch-sample',
        flight({ edgeId: 'south', position: (front as PorchSteps).position }),
      ),
    )

    expect(rejection.message).toMatch(/overlap/i)
    expect(project).toStrictEqual(before)
  })

  it('refuses a flight that reaches past the end of its edge and leaves the document as it was', () => {
    const project = projectWithPorches({ ground: [samplePorch()] })
    const before = structuredClone(project)

    const rejection = refusalOf(
      porchDispatcher(project),
      addPorchSteps(GROUND_FLOOR_ID, 'porch-sample', flight({ edgeId: 'east', position: 2000 })),
    )

    expect(rejection.rule).toBe('porch/steps-within-edge')
    expect(rejection.message).toMatch(/lie within their edge/i)
    expect(project).toStrictEqual(before)
  })

  it('refuses an add for a porch that is not on the floor', () => {
    const project = projectWithPorches({ ground: [samplePorch()] })
    const before = structuredClone(project)

    const rejection = refusalOf(
      porchDispatcher(project),
      addPorchSteps(UPPER_FLOOR_ID, 'porch-sample', flight()),
    )

    expect(rejection.rule).toBe('porch/not-on-floor')
    expect(rejection.message).toMatch(/Porch porch-sample is not on floor/)
    expect(project).toStrictEqual(before)
  })
})

describe('removePorchSteps', () => {
  it('removes the named flight and keeps the others in order', () => {
    const porch = porchWithThreeFlights()
    const project = projectWithPorches({ ground: [porch] })

    porchDispatcher(project).dispatch(
      removePorchSteps(GROUND_FLOOR_ID, 'porch-sample', 'back-steps'),
    )

    expect(porchOnGround(project)).toEqual({
      ...porch,
      steps: porch.steps.filter((steps) => steps.id !== 'back-steps'),
    })
    expect(porchOnGround(project)?.steps.map((steps) => steps.id)).toEqual([
      'front-steps',
      'side-steps',
    ])
  })

  it('keeps the finish of a removed flight and the finish of the steps', () => {
    const project = projectWithPorches({ ground: [porchWithThreeFlights()] })
    const sage = solidTreatment(colorFromHex('#9aa583'), 'satin')
    project.paint = {
      [surfaceKey(porchPartSurface('porch-sample', 'steps'))]: sage,
      [surfaceKey(porchFlightSurface('porch-sample', 'back-steps'))]: sage,
    }

    porchDispatcher(project).dispatch(
      removePorchSteps(GROUND_FLOOR_ID, 'porch-sample', 'back-steps'),
    )

    expect(Object.keys(project.paint ?? {}).sort()).toEqual([
      'porch-part:porch-sample:steps',
      'porch-part:porch-sample:steps:back-steps',
    ])
  })

  it('removes one of two flights and leaves the other', () => {
    const [front] = samplePorch().steps
    const side = flight({ id: 'side-steps', edgeId: 'west' })
    const project = projectWithPorches({
      ground: [samplePorch({ steps: [front as PorchSteps, side] })],
    })

    porchDispatcher(project).dispatch(
      removePorchSteps(GROUND_FLOOR_ID, 'porch-sample', 'side-steps'),
    )

    expect(porchOnGround(project)?.steps).toEqual([front])
  })

  it('undoes a remove in one step and brings the flight back at its place in the list', () => {
    const porch = porchWithThreeFlights()
    const project = projectWithPorches({ ground: [porch] })
    const dispatcher = porchDispatcher(project)
    dispatcher.dispatch(removePorchSteps(GROUND_FLOOR_ID, 'porch-sample', 'back-steps'))

    dispatcher.undo()

    expect(porchOnGround(project)).toStrictEqual(porch)
    expect(porchOnGround(project)?.steps.map((steps) => steps.id)).toEqual([
      'front-steps',
      'back-steps',
      'side-steps',
    ])
  })

  it('keeps an edit of a flight and the remove that follows it as two undo steps', () => {
    const porch = porchWithThreeFlights()
    const project = projectWithPorches({ ground: [porch] })
    const dispatcher = porchDispatcher(project)
    const moved = porch.steps.map((steps) =>
      steps.id === 'back-steps' ? { ...steps, position: 1000 } : steps,
    )
    dispatcher.dispatch(setPorchSteps(GROUND_FLOOR_ID, 'porch-sample', moved))
    dispatcher.dispatch(removePorchSteps(GROUND_FLOOR_ID, 'porch-sample', 'back-steps'))

    dispatcher.undo()
    expect(porchOnGround(project)?.steps).toEqual(moved)

    dispatcher.undo()
    expect(porchOnGround(project)).toStrictEqual(porch)
  })

  it('refuses a remove of a flight the porch does not have, with "Porch porch-sample has no steps missing-steps"', () => {
    const project = projectWithPorches({ ground: [samplePorch()] })
    const before = structuredClone(project)

    const rejection = refusalOf(
      porchDispatcher(project),
      removePorchSteps(GROUND_FLOOR_ID, 'porch-sample', 'missing-steps'),
    )

    expect(rejection.rule).toBe('porch/no-such-steps')
    expect(rejection.message).toBe('Porch porch-sample has no steps missing-steps')
    expect(project).toStrictEqual(before)
  })
})

describe('the commands for one flight of porch steps', () => {
  it('describes the commands as "Add porch steps" and "Remove porch steps"', () => {
    const added = flight()

    const add = addPorchSteps(GROUND_FLOOR_ID, 'porch-sample', added)
    const remove = removePorchSteps(GROUND_FLOOR_ID, 'porch-sample', 'front-steps')

    expect(add.description).toBe('Add porch steps')
    expect(remove.description).toBe('Remove porch steps')
    expect(add.type).toBe(ADD_PORCH_STEPS)
    expect(add.type).toBe('floor/add-porch-steps')
    expect(add.params).toEqual({ floorId: GROUND_FLOOR_ID, porchId: 'porch-sample', steps: added })
    expect(remove.type).toBe(REMOVE_PORCH_STEPS)
    expect(remove.type).toBe('floor/remove-porch-steps')
    expect(remove.params).toEqual({
      floorId: GROUND_FLOOR_ID,
      porchId: 'porch-sample',
      stepsId: 'front-steps',
    })
    expect(Object.values(add).filter((member) => typeof member === 'function')).toEqual([])
    expect(Object.values(remove).filter((member) => typeof member === 'function')).toEqual([])
  })
})
