import { describe, expect, it } from 'vitest'
import type { Porch } from '../../model/porch'
import type { Project } from '../../model/types'
import { sampleFlight, samplePorch } from '../../porch/porch-samples-test-support'
import { addPorchSteps, removePorchSteps } from './porch-commands'
import {
  GROUND_FLOOR_ID,
  clockwiseSampleOutline,
  groundPorches,
  porchDispatcher,
  projectWithPorches,
} from './porch-commands-test-support'

const SOUTH_STORED_POSITION_MM = 1000
const SOUTH_WOUND_POSITION_MM = 5000
const EAST_STORED_POSITION_MM = 800
const EAST_WOUND_POSITION_MM = 1600
const ADDED_POSITION_MM = 1200

function porchOnGround(project: Project): Porch | undefined {
  return groundPorches(project)?.find((porch) => porch.id === 'porch-sample')
}

// The format reads a clockwise outline as the same loop wound counterclockwise, and a stored
// position is measured along the stored edge, so a flight keeps its place in plan when the porch
// is wound by the command that stores it.
describe('addPorchSteps and removePorchSteps on a porch stored clockwise', () => {
  it('keeps the flights already on the porch in place when a flight is added', () => {
    const porch = samplePorch({
      outline: clockwiseSampleOutline(),
      steps: [sampleFlight('front-steps', 'south', SOUTH_STORED_POSITION_MM)],
    })
    const project = projectWithPorches({ ground: [porch] })
    const added = sampleFlight('side-steps', 'east', ADDED_POSITION_MM)

    porchDispatcher(project).dispatch(addPorchSteps(GROUND_FLOOR_ID, 'porch-sample', added))

    expect(porchOnGround(project)?.steps).toEqual([
      sampleFlight('front-steps', 'south', SOUTH_WOUND_POSITION_MM),
      added,
    ])
  })

  it('keeps the other flights in place when a flight is removed', () => {
    const porch = samplePorch({
      outline: clockwiseSampleOutline(),
      steps: [
        sampleFlight('front-steps', 'south', SOUTH_STORED_POSITION_MM),
        sampleFlight('side-steps', 'east', EAST_STORED_POSITION_MM),
      ],
    })
    const project = projectWithPorches({ ground: [porch] })

    porchDispatcher(project).dispatch(
      removePorchSteps(GROUND_FLOOR_ID, 'porch-sample', 'side-steps'),
    )

    expect(porchOnGround(project)?.steps).toEqual([
      sampleFlight('front-steps', 'south', SOUTH_WOUND_POSITION_MM),
    ])
  })

  it('keeps the flight that stays in place when the other of two is removed', () => {
    const porch = samplePorch({
      outline: clockwiseSampleOutline(),
      steps: [
        sampleFlight('front-steps', 'south', SOUTH_STORED_POSITION_MM),
        sampleFlight('side-steps', 'east', EAST_STORED_POSITION_MM),
      ],
    })
    const project = projectWithPorches({ ground: [porch] })

    porchDispatcher(project).dispatch(
      removePorchSteps(GROUND_FLOOR_ID, 'porch-sample', 'front-steps'),
    )

    expect(porchOnGround(project)?.steps).toEqual([
      sampleFlight('side-steps', 'east', EAST_WOUND_POSITION_MM),
    ])
  })
})
