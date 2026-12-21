import { describe, expect, it } from 'vitest'
import { floorWith, projectWith } from '../elements/edit-test-support'
import type { Porch, PorchEdge, PorchEdgeKind } from '../model/porch'
import type { Point, Project, Wall } from '../model/types'
import {
  exampleBuildingWalls,
  wrapAroundPorch,
} from '../porch/porch-inside-corner-samples-test-support'
import { acceptedPorch } from '../porch/porch-rules'
import { sampleFlight } from '../porch/porch-samples-test-support'
import { porchEdit } from './porch-edit'

const STEP_BACK = { x: 0, y: -500 }
const STEP_FORWARD = { x: 0, y: 500 }
const FLIGHT_POSITION_MM = 5000

const EDGE_IDS = ['south', 'east-end', 'south-wall', 'west-wall', 'north-end', 'west']

/** Every edge of the wrap-around porch open, except the ones named, which are attached. */
function kindsWithAttached(...attachedIds: string[]): Record<string, PorchEdgeKind> {
  return Object.fromEntries(
    EDGE_IDS.map((id) => [id, attachedIds.includes(id) ? 'attached' : 'open']),
  )
}

const AT_THE_HOUSE = kindsWithAttached('south-wall', 'west-wall')
const STEPPED_BACK = kindsWithAttached('west-wall')

function kindsById(edges: readonly PorchEdge[]): Record<string, PorchEdgeKind> {
  return Object.fromEntries(edges.map((edge) => [edge.id, edge.kind]))
}

function projectOf(porch: Porch, walls: Wall[]): Project {
  return projectWith([floorWith('ground', { porches: [porch], walls })])
}

function translated(project: Project, porchId: string, delta: Point): Project {
  const result = porchEdit.translate?.(project, [porchId], delta)
  if (result === undefined) throw new Error('porchEdit has no translate')
  return result
}

function porchOf(project: Project): Porch {
  const porch = project.floors[0]?.porches?.[0]
  if (porch === undefined) throw new Error('the porch is gone')
  return porch
}

describe('the edge kinds of a wrap-around porch that moves as an element', () => {
  it('leaves a porch that the rules accept, with the edge along the south wall open and the edge along the west wall attached', () => {
    const porch = wrapAroundPorch()

    const moved = porchOf(translated(projectOf(porch, exampleBuildingWalls()), porch.id, STEP_BACK))

    expect(acceptedPorch(moved)).toEqual(moved)
    expect(kindsById(moved.outline)).toEqual(STEPPED_BACK)
  })

  it('marks both wall edges attached when it moves back', () => {
    const porch = wrapAroundPorch()
    const walls = exampleBuildingWalls()

    const there = translated(projectOf(porch, walls), porch.id, STEP_BACK)
    const back = porchOf(translated(there, porch.id, STEP_FORWARD))

    expect(kindsById(back.outline)).toEqual(AT_THE_HOUSE)
  })

  it('keeps an edge open when it holds a flight, as it comes back to the wall', () => {
    const porch = wrapAroundPorch()
    const walls = exampleBuildingWalls()
    const there = porchOf(translated(projectOf(porch, walls), porch.id, STEP_BACK))
    const withFlight = {
      ...there,
      steps: [sampleFlight('steps-1', 'south-wall', FLIGHT_POSITION_MM)],
    }

    const back = porchOf(translated(projectOf(withFlight, walls), porch.id, STEP_FORWARD))

    expect(kindsById(back.outline)).toEqual(STEPPED_BACK)
    expect(back.steps).toEqual(withFlight.steps)
  })
})
