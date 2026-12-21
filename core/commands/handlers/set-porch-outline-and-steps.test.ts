import { describe, expect, it } from 'vitest'
import type { Porch, PorchEdge, PorchSteps } from '../../model/porch'
import { samplePorch } from '../../porch/porch-samples-test-support'
import { stepsFittedTo } from '../../porch/porch-steps-fit'
import { SET_PORCH_OUTLINE, setPorchOutline, setPorchOutlineAndSteps } from './porch-commands'
import {
  GROUND_FLOOR_ID,
  clockwiseSampleOutline,
  groundPorches,
  porchDispatcher,
  projectWithPorches,
  refusalOf,
} from './porch-commands-test-support'

const EAST_MM = 6000
const DEPTH_MM = 2400
const FLIGHT_MM = 5300
const FLIGHT_BEYOND_SHORT_EDGE_MM = 3000
const SHORT_SOUTH_MM = 2000
const SHORT_SOUTH_FLIGHT_MM = 1400
const OFF_CENTER_MM = 1000
const WEST_REACHES_MM = [-1000, -2000, -3000]
const FLIGHT_AFTER_WEST_AT_MINUS_3000_MM = 8300

/** The sample rectangle counterclockwise, with its west side at `westX` and its east side at `eastX`. */
function outlineBetween(westX: number, eastX = EAST_MM): PorchEdge[] {
  return [
    { id: 'south', start: { x: westX, y: 0 }, kind: 'open' },
    { id: 'east', start: { x: eastX, y: 0 }, kind: 'open' },
    { id: 'north', start: { x: eastX, y: DEPTH_MM }, kind: 'attached' },
    { id: 'west', start: { x: westX, y: DEPTH_MM }, kind: 'open' },
  ]
}

/** The sample porch whose flight on the south edge sits at `position` from the edge start. */
function porchWithFlightAt(position: number): Porch {
  const [flight] = samplePorch().steps
  return samplePorch({ steps: [{ ...flight!, position }] })
}

function porchOnGround(project: ReturnType<typeof projectWithPorches>): Porch | undefined {
  return groundPorches(project)?.find((porch) => porch.id === 'porch-sample')
}

function equalsPorch(actual: Porch | undefined, expected: Porch): boolean {
  return JSON.stringify(actual) === JSON.stringify(expected)
}

function dispatchOutlineAndSteps(
  porch: Porch,
  outline: PorchEdge[],
  steps: PorchSteps[] = stepsFittedTo(porch, outline),
) {
  const project = projectWithPorches({ ground: [porch] })
  porchDispatcher(project).dispatch(
    setPorchOutlineAndSteps(GROUND_FLOOR_ID, 'porch-sample', { outline, steps }),
  )
  return project
}

describe('setPorchOutlineAndSteps', () => {
  it('is a set-porch-outline command that carries the outline and the steps it was given', () => {
    const outline = outlineBetween(0)
    const steps = samplePorch().steps

    const command = setPorchOutlineAndSteps(GROUND_FLOOR_ID, 'porch-sample', { outline, steps })

    expect(command.type).toBe(SET_PORCH_OUTLINE)
    expect(command.params).toEqual({
      floorId: GROUND_FLOOR_ID,
      porchId: 'porch-sample',
      outline,
      steps,
    })
    expect(command.description).toBe('Set porch outline')
  })

  it('moves a flight with its place in plan when the west side moves out', () => {
    const porch = porchWithFlightAt(FLIGHT_MM)
    const outline = outlineBetween(-3000)

    const project = dispatchOutlineAndSteps(porch, outline)

    const [flight] = porchOnGround(project)?.steps ?? []
    expect(flight?.position).toBe(FLIGHT_AFTER_WEST_AT_MINUS_3000_MM)
    expect(porchOnGround(project)?.outline).toEqual(outline)
  })

  it('accepts a shrunk edge with the fitted steps, which a plain outline command refuses', () => {
    const porch = samplePorch()
    const outline = outlineBetween(0, SHORT_SOUTH_MM)
    const refused = projectWithPorches({ ground: [porch] })

    const rejection = refusalOf(
      porchDispatcher(refused),
      setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', outline),
    )
    const project = dispatchOutlineAndSteps(porch, outline)

    expect(rejection.rule).toBe('porch/steps-within-edge')
    expect(rejection.message).toMatch(/lie within edge/i)
    expect(porchOnGround(project)?.outline).toEqual(outline)
    expect(porchOnGround(project)?.steps).toEqual([
      { ...porch.steps[0], position: SHORT_SOUTH_FLIGHT_MM },
    ])
  })

  it('keeps a flight at its counterclockwise position when the outline is given clockwise', () => {
    const porch = porchWithFlightAt(OFF_CENTER_MM)

    const project = dispatchOutlineAndSteps(porch, clockwiseSampleOutline())

    expect(porchOnGround(project)).toEqual({ ...porch, outline: samplePorch().outline })
  })
})

describe('setPorchOutlineAndSteps when the steps do not fit the outline', () => {
  it('rejects and changes nothing for steps that still lie beyond the shortened edge', () => {
    const porch = samplePorch()
    const project = projectWithPorches({ ground: [porch] })
    const before = structuredClone(project)
    const staleSteps = [{ ...porch.steps[0]!, position: FLIGHT_BEYOND_SHORT_EDGE_MM }]

    const rejection = refusalOf(
      porchDispatcher(project),
      setPorchOutlineAndSteps(GROUND_FLOOR_ID, 'porch-sample', {
        outline: outlineBetween(0, SHORT_SOUTH_MM),
        steps: staleSteps,
      }),
    )

    expect(rejection.rule).toBe('porch/steps-within-edge')
    expect(rejection.message).toMatch(/lie within edge/i)
    expect(project).toStrictEqual(before)
  })
})

describe('setPorchOutlineAndSteps as one undo step for a drag', () => {
  it('takes back the outline and the steps together with one undo', () => {
    const porch = porchWithFlightAt(FLIGHT_MM)
    const project = projectWithPorches({ ground: [porch] })
    const dispatcher = porchDispatcher(project)
    const outline = outlineBetween(-3000)
    dispatcher.dispatch(
      setPorchOutlineAndSteps(GROUND_FLOOR_ID, 'porch-sample', {
        outline,
        steps: stepsFittedTo(porch, outline),
      }),
    )

    dispatcher.undo()

    expect(porchOnGround(project)).toEqual(porch)
  })

  it('undoes three commands in a row for one porch back to the porch before the first', () => {
    const porch = porchWithFlightAt(FLIGHT_MM)
    const project = projectWithPorches({ ground: [porch] })
    const dispatcher = porchDispatcher(project)
    for (const westX of WEST_REACHES_MM) {
      const outline = outlineBetween(westX)
      dispatcher.dispatch(
        setPorchOutlineAndSteps(GROUND_FLOOR_ID, 'porch-sample', {
          outline,
          steps: stepsFittedTo(porch, outline),
        }),
      )
    }
    expect(porchOnGround(project)?.steps[0]?.position).toBe(FLIGHT_AFTER_WEST_AT_MINUS_3000_MM)

    dispatcher.undo()
    expect(porchOnGround(project)).toEqual(porch)

    dispatcher.redo()
    expect(porchOnGround(project)?.outline).toEqual(outlineBetween(-3000))
    expect(porchOnGround(project)?.steps[0]?.position).toBe(FLIGHT_AFTER_WEST_AT_MINUS_3000_MM)
  })

  describe('when a plain outline edit and one that carries steps meet', () => {
    const porch = porchWithFlightAt(FLIGHT_MM)
    const outline = outlineBetween(-3000)

    function withSteps() {
      return setPorchOutlineAndSteps(GROUND_FLOOR_ID, 'porch-sample', {
        outline,
        steps: stepsFittedTo(porch, outline),
      })
    }

    function plain() {
      return setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', outlineBetween(-4000))
    }

    it('does not merge a later plain edit onto an earlier one that carries steps', () => {
      expect(plain().coalesceWith?.(withSteps())).toBeNull()
    })

    it('merges a later edit that carries steps onto an earlier plain one', () => {
      expect(withSteps().coalesceWith?.(plain())).not.toBeNull()
    })
  })

  it('redoes a plain outline edit after a drag to the porch the user saw', () => {
    const porch = porchWithFlightAt(FLIGHT_MM)
    const project = projectWithPorches({ ground: [porch] })
    const dispatcher = porchDispatcher(project)
    const outline = outlineBetween(-3000)
    dispatcher.dispatch(
      setPorchOutlineAndSteps(GROUND_FLOOR_ID, 'porch-sample', {
        outline,
        steps: stepsFittedTo(porch, outline),
      }),
    )
    dispatcher.dispatch(setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', outlineBetween(-4000)))
    const seen = structuredClone(porchOnGround(project))

    let undone = 0
    while (!equalsPorch(porchOnGround(project), porch) && dispatcher.undo().status === 'applied')
      undone += 1
    for (let redone = 0; redone < undone; redone += 1) dispatcher.redo()

    expect(porchOnGround(project)).toEqual(seen)
  })

  it('redoes a drag whose steps edit merged onto a plain outline edit with its fitted steps', () => {
    const porch = porchWithFlightAt(FLIGHT_MM)
    const project = projectWithPorches({ ground: [porch] })
    const dispatcher = porchDispatcher(project)
    const outline = outlineBetween(-3000)
    dispatcher.dispatch(setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', outlineBetween(-4000)))
    dispatcher.dispatch(
      setPorchOutlineAndSteps(GROUND_FLOOR_ID, 'porch-sample', {
        outline,
        steps: stepsFittedTo(porch, outline),
      }),
    )

    dispatcher.undo()
    expect(porchOnGround(project)).toEqual(porch)
    dispatcher.redo()

    expect(porchOnGround(project)?.outline).toEqual(outline)
    expect(porchOnGround(project)?.steps[0]?.position).toBe(FLIGHT_AFTER_WEST_AT_MINUS_3000_MM)
  })
})
