import { describe, expect, it } from 'vitest'
import { NO_ROOF_OVER } from '../chimney/chimney-extent'
import { createChimney, createEmptyProject, createFloor, createWall } from '../model/factories'
import type { Project } from '../model/types'
import { sampleRoof } from '../roof/roof-samples-test-support'
import { chimneyKind } from './chimney-kind'
import { deriveChimneyNodes } from './chimney-scene-node'
import { nodesOf } from './nodes-of'
import { deriveSceneGraph } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const GROUND = 'floor-ground'
const STACK_SIZE_MM = 610
const HEIGHT_ABOVE_ROOF_MM = 914
const RIDGE_CENTER = { x: 5000, y: 3000 }
const SOUTH_EAVE_CENTER = { x: 5000, y: 0 }
const RIDGE_HEIGHT_MM = 4200
const STEEP_RIDGE_HEIGHT_MM = 4950
const STEEP_PITCH = 0.75
const SOUTH_SLOPE = 0.5
const HALF_STACK_MM = STACK_SIZE_MM / 2
const PLATE_HEIGHT_MM = 2700
const HIGHEST_SAMPLE_MM = PLATE_HEIGHT_MM + SOUTH_SLOPE * HALF_STACK_MM

function houseWithStackAt(position: { x: number; y: number }, withRoof = true): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  const floor = createFloor('Ground', { id: GROUND, elevation: 0 })
  project.floors = [withRoof ? { ...floor, roofs: [sampleRoof()] } : floor]
  project.chimneys = [
    createChimney({
      id: 'stack',
      position,
      width: STACK_SIZE_MM,
      depth: STACK_SIZE_MM,
      baseFloorId: GROUND,
      heightAboveRoof: HEIGHT_ABOVE_ROOF_MM,
    }),
  ]
  return project
}

function withPitch(project: Project, pitch: number): Project {
  return {
    ...project,
    floors: project.floors.map((floor) => ({
      ...floor,
      roofs: (floor.roofs ?? []).map((roof) => ({ ...roof, pitch })),
    })),
  }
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

describe('the chimney nodes of a scene graph with a roof', () => {
  it('ends a stack above the roof surface at its center and marks it as over the roof', () => {
    const nodes = stackNodesOf(houseWithStackAt(RIDGE_CENTER))

    expect(nodes.at(-1)?.top).toBe(RIDGE_HEIGHT_MM + HEIGHT_ABOVE_ROOF_MM)
    expect(nodes.at(-1)?.roofOver).toBe(true)
  })

  it('raises the stack top when the pitch of the roof rises', () => {
    const steeper = withPitch(houseWithStackAt(RIDGE_CENTER), STEEP_PITCH)

    expect(stackNodesOf(steeper).at(-1)?.top).toBe(STEEP_RIDGE_HEIGHT_MM + HEIGHT_ABOVE_ROOF_MM)
  })

  it('ends a stack half outside the roof outline above the highest sample over the roof', () => {
    const nodes = stackNodesOf(houseWithStackAt(SOUTH_EAVE_CENTER))

    expect(nodes.at(-1)?.top).toBeCloseTo(HIGHEST_SAMPLE_MM + HEIGHT_ABOVE_ROOF_MM, 6)
    expect(nodes.at(-1)?.roofOver).toBe(true)
  })

  it('derives the same nodes as no roof when the project has no roof', () => {
    const project = houseWithStackAt(RIDGE_CENTER, false)

    expect(stackNodesOf(project)).toEqual(deriveChimneyNodes(project, NO_ROOF_OVER))
  })
})

describe('one session scene graph deriver with a roof', () => {
  it('gives a new chimney array after a roof edit', () => {
    const { derive } = createSceneGraphDeriver()
    const project = houseWithStackAt(RIDGE_CENTER)
    const before = nodesOf(derive(project), chimneyKind)

    const edited = withPitch(project, STEEP_PITCH)
    const after = nodesOf(derive(edited), chimneyKind)

    expect(after).not.toBe(before)
    expect(after).toEqual(stackNodesOf(edited))
    expect(after.at(-1)?.top).toBe(STEEP_RIDGE_HEIGHT_MM + HEIGHT_ABOVE_ROOF_MM)
  })

  it('gives a new chimney array after a roof edit on one floor of a project with two floors', () => {
    const { derive } = createSceneGraphDeriver()
    const project = houseWithStackAt(RIDGE_CENTER)
    const upper = createFloor('Upper', { id: 'floor-upper', elevation: 3000 })
    const before = nodesOf(derive({ ...project, floors: [...project.floors, upper] }), chimneyKind)

    const steeperGround = withPitch(project, STEEP_PITCH).floors
    const edited = { ...project, floors: [...steeperGround, upper] }
    const after = nodesOf(derive(edited), chimneyKind)

    expect(after).not.toBe(before)
    expect(after).toEqual(stackNodesOf(edited))
  })

  it('gives the same chimney array after a wall edit', () => {
    const { derive } = createSceneGraphDeriver()
    const project = houseWithStackAt(RIDGE_CENTER)
    const before = nodesOf(derive(project), chimneyKind)

    const after = nodesOf(derive(withWall(project)), chimneyKind)

    expect(after).toBe(before)
  })
})
