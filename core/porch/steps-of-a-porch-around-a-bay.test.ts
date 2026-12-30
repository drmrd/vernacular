import { describe, expect, it } from 'vitest'
import { bayGrounds } from '../bay/bay-ground'
import { addPorchSteps } from '../commands/handlers/porch-commands'
import { projectDispatcher } from '../commands/testing/sample-results'
import { polygonArea } from '../geometry/polygon'
import type { Point } from '../model/types'
import { isPorchSceneNode } from '../scene/porch-scene-node'
import { deriveSceneGraph } from '../scene/scene-graph'
import { solidMetByFlight } from './flight-beside-house'
import {
  boxBay,
  contextOf,
  flight,
  house,
  IN_FRONT,
  porchOf,
} from './flight-beside-house-test-support'

/** The middle of the south wall and of the front of the porch, which is 6000 long. */
const MIDDLE_OF_THE_WALL_MM = 4000
const MIDDLE_OF_THE_FRONT_MM = 3000
/** The flight 1200 wide with its east side at the west side of the bay, at x 3025. */
const BESIDE_THE_BAY_MM = 1425
const FLOOR_LEVEL_DROP_MM = 0

const areaOf = (parts: readonly (readonly Point[])[]): number =>
  parts.reduce((sum, part) => sum + Math.abs(polygonArea([...part])), 0)

const widthOf = (corners: readonly Point[]): [number, number] => {
  const xs = corners.map(({ x }) => Math.round(x))
  return [Math.min(...xs), Math.max(...xs)]
}

/** The porch in front of a house with a bay this deep, once a flight is added at its middle. */
function porchWithStepsAtItsMiddle(depth: number) {
  const project = house([boxBay({ position: MIDDLE_OF_THE_WALL_MM, depth })])
  const ground = project.floors[0]!
  ground.porches = [porchOf(IN_FRONT, [], FLOOR_LEVEL_DROP_MM)]
  const steps = flight('south', MIDDLE_OF_THE_FRONT_MM)
  projectDispatcher(project).dispatch(addPorchSteps(ground.id, 'porch', steps))
  const porch = project.floors[0]!.porches![0]!
  const [node] = (deriveSceneGraph(project).elements.porch ?? []).filter(isPorchSceneNode)
  return {
    project,
    porch,
    deckParts: node!.deck!.parts,
    treads: node!.flights.flatMap((drawn) => drawn.treads.map(({ corners }) => corners)),
    bay: bayGrounds(project.floors[0]!)[0]!,
  }
}

describe('new steps at the front of a porch whose deck stops at a bay window', () => {
  it('stay in the middle in front of a bay that ends behind the front of the porch', () => {
    const { porch, deckParts } = porchWithStepsAtItsMiddle(600)

    expect(porch.steps.map(({ position }) => position)).toEqual([MIDDLE_OF_THE_FRONT_MM])
    // The bay takes 1950 by 600 of the 6000 by 1200 of the porch.
    expect(areaOf(deckParts)).toBeCloseTo(6000 * 1200 - 1950 * 600, 0)
  })

  it('move beside a bay that comes through the front, where the deck goes on', () => {
    const { project, porch, deckParts, treads, bay } = porchWithStepsAtItsMiddle(1500)

    expect(porch.steps.map(({ position }) => Math.round(position))).toEqual([BESIDE_THE_BAY_MM])
    expect(solidMetByFlight(porch, porch.steps[0]!, contextOf(project))).toBeUndefined()
    const [west] = widthOf(bay)
    expect(treads.map(widthOf)).toEqual(treads.map(() => [west - 1200, west]))
    expect(deckParts.map(widthOf)).toContainEqual([1000, west])
  })
})
