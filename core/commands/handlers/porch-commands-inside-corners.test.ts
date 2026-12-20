import { describe, expect, it } from 'vitest'
import type { Porch, PorchEdge } from '../../model/porch'
import type { Project } from '../../model/types'
import {
  SAMPLE_SUPPORTS,
  wrapAroundPorch,
} from '../../porch/porch-inside-corner-samples-test-support'
import { checkedPorch } from '../../porch/porch-rules'
import { sampleFlight, samplePorch } from '../../porch/porch-samples-test-support'
import {
  addPorch,
  addPorchSteps,
  removePorchSteps,
  setPorchOutline,
  setPorchParameters,
  setPorchSteps,
  type PorchParameters,
} from './porch-commands'
import {
  GROUND_FLOOR_ID,
  groundPorches,
  porchDispatcher,
  projectWithPorches,
  refusalOf,
} from './porch-commands-test-support'

const WRAP_AROUND_ID = 'porch-wrap-around'
const SOUTH_FLIGHT_POSITION_MM = 3000
const WEST_FLIGHT_POSITION_MM = 4000
const NEW_PITCH = 0.5
const NEW_OVERHANG_MM = 200
const NEW_PLATE_HEIGHT_MM = 2600

const PARAMETERS: PorchParameters = {
  deckDrop: 300,
  plateHeight: NEW_PLATE_HEIGHT_MM,
  wallTie: 'column',
  supports: { ...SAMPLE_SUPPORTS, shape: 'round' },
  railing: { height: 1000 },
  roof: { pitch: NEW_PITCH, overhang: NEW_OVERHANG_MM },
}

function storedPorch(project: Project): Porch | undefined {
  return groundPorches(project)?.[0]
}

function withObliqueWestEdge(outline: PorchEdge[]): PorchEdge[] {
  return outline.map((edge) =>
    edge.id === 'west' ? { ...edge, start: { x: -1500, y: 6000 } } : edge,
  )
}

describe('the porch commands with a porch that has inside corners', () => {
  it('adds a wrap-around porch as the porch rules return it, and one undo takes it away', () => {
    const project = projectWithPorches()
    const dispatcher = porchDispatcher(project)

    dispatcher.dispatch(addPorch(GROUND_FLOOR_ID, wrapAroundPorch()))
    expect(groundPorches(project)).toEqual([checkedPorch(wrapAroundPorch())])

    dispatcher.undo()
    expect('porches' in (project.floors[0] ?? {})).toBe(false)
  })

  it('turns the rectangle sample into a wrap-around outline and back, keeping its flight', () => {
    const project = projectWithPorches({ ground: [samplePorch()] })
    const dispatcher = porchDispatcher(project)

    dispatcher.dispatch(setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', wrapAroundPorch().outline))
    expect(storedPorch(project)).toEqual({
      ...samplePorch(),
      outline: wrapAroundPorch().outline,
    })

    dispatcher.dispatch(setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', samplePorch().outline))
    expect(storedPorch(project)).toEqual(samplePorch())
  })

  it('replaces the parameters of a wrap-around porch and keeps its outline', () => {
    const project = projectWithPorches({ ground: [wrapAroundPorch()] })

    porchDispatcher(project).dispatch(
      setPorchParameters(GROUND_FLOOR_ID, WRAP_AROUND_ID, PARAMETERS),
    )

    expect(storedPorch(project)).toEqual({ ...wrapAroundPorch(), ...PARAMETERS })
  })

  it('adds, sets, and removes flights of steps on the open edges of a wrap-around porch', () => {
    const project = projectWithPorches({ ground: [wrapAroundPorch()] })
    const dispatcher = porchDispatcher(project)
    const south = sampleFlight('steps-south', 'south', SOUTH_FLIGHT_POSITION_MM)
    const west = sampleFlight('steps-west', 'west', WEST_FLIGHT_POSITION_MM)

    dispatcher.dispatch(addPorchSteps(GROUND_FLOOR_ID, WRAP_AROUND_ID, south))
    expect(storedPorch(project)?.steps).toEqual([south])

    dispatcher.dispatch(setPorchSteps(GROUND_FLOOR_ID, WRAP_AROUND_ID, [south, west]))
    expect(storedPorch(project)?.steps).toEqual([south, west])

    dispatcher.dispatch(removePorchSteps(GROUND_FLOOR_ID, WRAP_AROUND_ID, 'steps-south'))
    expect(storedPorch(project)?.steps).toEqual([west])
  })

  it('refuses an outline with an oblique edge beside an inside corner and leaves the document as it was', () => {
    const project = projectWithPorches({ ground: [wrapAroundPorch()] })
    const before = structuredClone(project)

    const rejection = refusalOf(
      porchDispatcher(project),
      setPorchOutline(
        GROUND_FLOOR_ID,
        WRAP_AROUND_ID,
        withObliqueWestEdge(wrapAroundPorch().outline),
      ),
    )

    expect(rejection.rule).toBe('porch/outline-square-corners')
    expect(rejection.message).toMatch(/square corners/)
    expect(project).toStrictEqual(before)
  })
})
