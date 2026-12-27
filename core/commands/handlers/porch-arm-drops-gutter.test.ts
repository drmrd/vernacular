import { describe, expect, it } from 'vitest'
import type { Porch } from '../../model/porch'
import type { Point, Project } from '../../model/types'
import {
  PORCH_ID,
  addArm,
  drawnPorch,
  projectWithShed,
  rectangle,
} from '../../porch/porch-arm-shed-roof-test-support'
import { PORCH_GUTTER, withPorchGutters } from '../../porch/porch-gutter-samples-test-support'
import { setPorchOutlineAndSteps } from './porch-commands'
import { GROUND_FLOOR_ID, porchDispatcher } from './porch-commands-test-support'
import { storedGutters, storedPorch } from './set-porch-roof-gutters-test-support'

/**
 * A shed porch along the south face of the house and round its south-east corner, where a leg runs
 * north with a gap between it and the east face. The north end of the leg is an eave.
 */
const CORNERS: readonly Point[] = [
  { x: -100, y: -2100 },
  { x: 10100, y: -2100 },
  { x: 10100, y: 1000 },
  { x: 9000, y: 1000 },
  { x: 9000, y: -600 },
  { x: 8100, y: -600 },
  { x: 8100, y: -100 },
  { x: -100, y: -100 },
]
/** Fills the gap, so that the north end of the leg runs up to the house. */
const ARM_IN_THE_GAP = rectangle([8100, -600], [9000, 1000])
const LEG_END: Point = { x: 10100, y: 1000 }

/** The porch with the same box gutter on each of its eaves. */
function porchWithGuttersOnItsEaves(): Porch {
  const porch = drawnPorch(CORNERS)
  const eaves = porch.outline.filter(({ roofEdge }) => roofEdge === 'eave')
  return withPorchGutters(porch, Object.fromEntries(eaves.map(({ id }) => [id, PORCH_GUTTER])))
}

function projectWith(porch: Porch): Project {
  const project = projectWithShed()
  project.floors[0]!.porches = [porch]
  return project
}

const legEndOf = ({ outline }: Porch) =>
  outline.find(({ start }) => start.x === LEG_END.x && start.y === LEG_END.y)!

describe('an arm that turns a guttered eave of a shed porch into a gable', () => {
  it('takes the gutter of that edge along, and one undo gives the edge kind and the gutter back', () => {
    const porch = porchWithGuttersOnItsEaves()
    const project = projectWith(porch)
    const dispatcher = porchDispatcher(project)
    expect(legEndOf(porch)).toMatchObject({ roofEdge: 'eave', gutter: PORCH_GUTTER })

    dispatcher.dispatch(
      setPorchOutlineAndSteps(GROUND_FLOOR_ID, PORCH_ID, addArm(project, ARM_IN_THE_GAP)),
    )

    const withArm = storedPorch(project)
    expect(legEndOf(withArm).id).toBe(legEndOf(porch).id)
    expect(legEndOf(withArm).roofEdge).toBe('gable')
    expect('gutter' in legEndOf(withArm)).toBe(false)
    const eaves = withArm.outline.filter(({ roofEdge }) => roofEdge === 'eave')
    expect(Object.keys(storedGutters(project))).toEqual(eaves.map(({ id }) => id))
    expect(eaves).toHaveLength(2)

    dispatcher.undo()

    expect(storedPorch(project)).toStrictEqual(porch)
    expect(dispatcher.canUndo()).toBe(false)
  })
})
