import { describe, expect, it } from 'vitest'
import { createChimney, createEmptyProject, createFloor, createWall } from '../model/factories'
import type { Porch } from '../model/porch'
import type { Project } from '../model/types'
import { porchWithoutRoof, samplePorch } from '../porch/porch-samples-test-support'
import { chimneyKind } from './chimney-kind'
import { nodesOf } from './nodes-of'
import { deriveSceneGraph } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const GROUND = 'floor-ground'
const STACK_SIZE_MM = 610
const HEIGHT_ABOVE_ROOF_MM = 914
const OVER_PORCH_ROOF = { x: 3000, y: 1200 }
const RAISED_PLATE_HEIGHT_MM = 3600
const STEEPER_PITCH = 0.6
const MOVE_AWAY_MM = 8000
const TALLER_RAILING_MM = 1100

/** The one stack array of every project here, as a session keeps it across an edit of a floor. */
const STACKS = [
  createChimney({
    id: 'stack',
    position: OVER_PORCH_ROOF,
    width: STACK_SIZE_MM,
    depth: STACK_SIZE_MM,
    baseFloorId: GROUND,
    heightAboveRoof: HEIGHT_ABOVE_ROOF_MM,
  }),
]

function houseWithPorch(porch: Porch | undefined): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  const floor = createFloor('Ground', { id: GROUND, elevation: 0 })
  project.floors = [porch === undefined ? floor : { ...floor, porches: [porch] }]
  project.chimneys = STACKS
  return project
}

function withWall(project: Project): Project {
  const wall = createWall({ x: 0, y: 0 }, { x: 1000, y: 0 }, { id: 'wall' })
  return {
    ...project,
    floors: project.floors.map((floor) => ({ ...floor, walls: [wall] })),
  }
}

function stackNodesOf(project: Project) {
  return nodesOf(deriveSceneGraph(project), chimneyKind)
}

function raisedPlate(porch: Porch): Porch {
  return { ...porch, plateHeight: RAISED_PLATE_HEIGHT_MM }
}

function steeper(porch: Porch): Porch {
  return { ...porch, roof: { ...porch.roof!, pitch: STEEPER_PITCH } }
}

function movedAway(porch: Porch): Porch {
  const outline = porch.outline.map((edge) => ({
    ...edge,
    start: { x: edge.start.x + MOVE_AWAY_MM, y: edge.start.y },
  }))
  return { ...porch, outline }
}

describe('one session scene graph deriver with a stack over a porch roof', () => {
  it.each<readonly [string, Porch | undefined, Porch | undefined]>([
    ['raises the plate height of the porch', samplePorch(), raisedPlate(samplePorch())],
    ['steepens the pitch of the porch roof', samplePorch(), steeper(samplePorch())],
    ['removes the roof of the porch', samplePorch(), porchWithoutRoof()],
    ['adds a porch with a roof under the stack', undefined, samplePorch()],
    ['removes the porch', samplePorch(), undefined],
    ['moves the porch away from the stack', samplePorch(), movedAway(samplePorch())],
  ])('gives the stack the top of a fresh derivation after an edit that %s', (_name, from, to) => {
    const { derive } = createSceneGraphDeriver()
    const before = nodesOf(derive(houseWithPorch(from)), chimneyKind)
    const edited = houseWithPorch(to)

    const after = nodesOf(derive(edited), chimneyKind)

    expect(stackNodesOf(edited).at(-1)?.top).not.toBe(before.at(-1)?.top)
    expect(after).toEqual(stackNodesOf(edited))
  })

  it('gives the same chimney array after a wall edit', () => {
    const { derive } = createSceneGraphDeriver()
    const project = houseWithPorch(samplePorch())
    const before = nodesOf(derive(project), chimneyKind)

    const after = nodesOf(derive(withWall(project)), chimneyKind)

    expect(after).toBe(before)
  })

  it('gives the same chimney array after a railing edit, which leaves every roof alone', () => {
    const { derive } = createSceneGraphDeriver()
    const before = nodesOf(derive(houseWithPorch(samplePorch())), chimneyKind)
    const edited = houseWithPorch(samplePorch({ railing: { height: TALLER_RAILING_MM } }))

    const after = nodesOf(derive(edited), chimneyKind)

    expect(after).toBe(before)
  })

  it('gives the stack the top of a fresh derivation after a railing edit', () => {
    const { derive } = createSceneGraphDeriver()
    derive(houseWithPorch(samplePorch()))
    const edited = houseWithPorch(samplePorch({ railing: { height: TALLER_RAILING_MM } }))

    const after = nodesOf(derive(edited), chimneyKind)

    expect(after).toEqual(stackNodesOf(edited))
  })
})
