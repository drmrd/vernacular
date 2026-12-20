import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../color/color'
import { createElementKindRegistry, type DerivationContext } from '../elements/element-kind'
import { createEmptyProject, createFloor, createOpening, createWall } from '../model/factories'
import { solidTreatment, surfaceKey } from '../model/paint'
import type { Porch } from '../model/porch'
import type { Floor, Project } from '../model/types'
import { samplePorch } from '../porch/porch-samples-test-support'
import { expectKindToCarry } from '../elements/element-kind-test-support'
import { nodesOf } from './nodes-of'
import { porchEdit } from './porch-edit'
import { porchHit } from './porch-hit'
import { PORCH_KIND_ID, porchKind } from './porch-kind'
import { porchLabel } from './porch-label'
import { porchPlanPrimitives } from './porch-plan-primitives'
import { deriveSceneGraph } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'
import { scopeSceneGraph } from './scene-scope'

const FIRST = 'floor-first'
const SECOND = 'floor-second'
const SECOND_ELEVATION_MM = 3000
const RAISED_ELEVATION_MM = 150
const TALLER_CEILING_MM = 2700
const LOWERED_GRADE_MM = -600
const SHALLOWER_DECK_DROP_MM = 300
const CLEAR_OF_NEIGHBOR_OFFSET_MM = 20000
const NO_DERIVATION_CONTEXT: DerivationContext = { planGeometry: [] }

const registry = createElementKindRegistry([porchKind])

function projectOf(floors: Floor[]): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return { ...project, floors }
}

function floorOf(id: string, porches: Porch[], extra: Partial<Floor> = {}): Floor {
  return { ...createFloor('Floor', { id, elevation: 0 }), porches, ...extra }
}

function withFloor(project: Project, floorId: string, change: Partial<Floor>): Project {
  return {
    ...project,
    floors: project.floors.map((floor) => (floor.id === floorId ? { ...floor, ...change } : floor)),
  }
}

const SPACED_PORCH_IDS = ['porch-a', 'porch-b', 'porch-c']

/**
 * A sample porch moved clear of the other spaced porches, because a porch node is rebuilt when any
 * body with an overlapping footprint box changes, whichever floor it is on.
 */
function spacedPorch(id: string, overrides: Partial<Porch> = {}): Porch {
  const slot = SPACED_PORCH_IDS.indexOf(id)
  if (slot < 0) throw new Error(`no spaced porch slot for ${id}`)
  const shift = slot * CLEAR_OF_NEIGHBOR_OFFSET_MM
  const sample = samplePorch({ id, ...overrides })
  return {
    ...sample,
    outline: sample.outline.map((edge) => ({
      ...edge,
      start: { x: edge.start.x + shift, y: edge.start.y },
    })),
  }
}

function porchesOf(...ids: string[]): Porch[] {
  return ids.map((id) => spacedPorch(id))
}

function twoFloors(): Project {
  return projectOf([
    floorOf(FIRST, porchesOf('porch-a', 'porch-b')),
    floorOf(SECOND, porchesOf('porch-c'), { elevation: SECOND_ELEVATION_MM }),
  ])
}

describe('the porch element kind', () => {
  it('is registered under the porch kind id', () => {
    expect(porchKind.id).toBe(PORCH_KIND_ID)
    expect(PORCH_KIND_ID).toBe('porch')
  })

  it('holds a node for each porch in floor order, and in list order within a floor', () => {
    const graph = deriveSceneGraph(twoFloors(), registry)

    const nodes = nodesOf(graph, porchKind)

    expect(nodes.map((node) => [node.element.id, node.floorId])).toEqual([
      ['porch-a', FIRST],
      ['porch-b', FIRST],
      ['porch-c', SECOND],
    ])
    expect(graph.elements.porch).toBe(nodes)
  })

  it('leaves the porch kind out of a graph with no porch', () => {
    const graph = deriveSceneGraph(projectOf([floorOf(FIRST, [])]), registry)

    expect('porch' in graph.elements).toBe(false)
  })

  it('carries the hit fields and the label of a porch', () => {
    const nodes = nodesOf(deriveSceneGraph(twoFloors(), registry), porchKind)

    expectKindToCarry({ kind: porchKind, hit: porchHit, label: porchLabel, nodes, edit: porchEdit })
  })

  it('gives no node for a porch that the porch rules reject, and keeps the others of its floor', () => {
    const rejected = samplePorch({ id: 'porch-bad', railing: { height: 0 } })
    const kept = samplePorch({ id: 'porch-a' })
    const project = projectOf([floorOf(FIRST, [kept, rejected])])
    const before = projectOf([floorOf(FIRST, [kept])])
    const { derive } = createSceneGraphDeriver(registry)
    const first = nodesOf(derive(before), porchKind)

    const nodes = nodesOf(derive(project), porchKind)

    expect(nodes.map((node) => node.element.id)).toEqual(['porch-a'])
    expect(nodes[0]).toBe(first[0])
  })

  it('draws the plan primitives of the porch deck, piers, and columns', () => {
    const [node] = nodesOf(deriveSceneGraph(twoFloors(), registry), porchKind)
    if (node === undefined) throw new Error('the porch has no node')

    const primitives = porchKind.planPrimitives(node, { floorId: FIRST })

    expect(primitives.length).toBeGreaterThan(0)
    expect(primitives).toEqual(porchPlanPrimitives(node, { floorId: FIRST }))
  })
})

describe('porch node reuse', () => {
  it('keeps the array and every node after a wall, an opening, and a paint edit', () => {
    const { derive } = createSceneGraphDeriver(registry)
    const project = twoFloors()
    const first = nodesOf(derive(project), porchKind)
    const wall = createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { id: 'wall-1' })
    const walled = withFloor(project, FIRST, { walls: [wall] })
    const door = createOpening({
      id: 'door-1',
      type: 'door',
      hostWallId: 'wall-1',
      position: 0.5,
    })
    const opened = withFloor(walled, FIRST, { openings: [door] })
    const treatment = solidTreatment(colorFromHex('#aabbcc'), 'matte')
    const painted = {
      ...opened,
      paint: { [surfaceKey({ kind: 'floor', floorId: FIRST })]: treatment },
    }

    const afterWall = nodesOf(derive(walled), porchKind)
    const afterOpening = nodesOf(derive(opened), porchKind)
    const afterPaint = nodesOf(derive(painted), porchKind)

    expect(first).toHaveLength(3)
    for (const after of [afterWall, afterOpening, afterPaint]) {
      expect(after).toBe(first)
      after.forEach((node, index) => expect(node).toBe(first[index]))
    }
  })

  it('keeps the node of the other porch and gives a new array after one porch of a floor changes', () => {
    const { derive } = createSceneGraphDeriver(registry)
    const untouched = spacedPorch('porch-b')
    const project = projectOf([
      floorOf(FIRST, [spacedPorch('porch-a'), untouched]),
      floorOf(SECOND, porchesOf('porch-c'), { elevation: SECOND_ELEVATION_MM }),
    ])
    const first = nodesOf(derive(project), porchKind)
    const edited = spacedPorch('porch-a', { deckDrop: SHALLOWER_DECK_DROP_MM })
    const changed = withFloor(project, FIRST, { porches: [edited, untouched] })

    const second = nodesOf(derive(changed), porchKind)

    expect(second).not.toBe(first)
    expect(second).toHaveLength(3)
    expect(second[0]).not.toBe(first[0])
    expect(second[1]).toBe(first[1])
    expect(second[2]).toBe(first[2])
  })

  it('keeps the node of a porch on the floor above when the porch below it changes only its deck drop', () => {
    const { derive } = createSceneGraphDeriver(registry)
    const [lower, upper] = [samplePorch({ id: 'porch-a' }), samplePorch({ id: 'porch-c' })]
    const floors = (below: Porch) => [
      floorOf(FIRST, [below]),
      floorOf(SECOND, [upper], { elevation: SECOND_ELEVATION_MM }),
    ]
    const first = nodesOf(derive(projectOf(floors(lower))), porchKind)

    const dropped = { ...lower, deckDrop: SHALLOWER_DECK_DROP_MM }
    const second = nodesOf(derive(projectOf(floors(dropped))), porchKind)
    expect(second[0]).not.toBe(first[0])
    expect(second[1]).toBe(first[1])
  })

  it('gives a new node after the elevation of the floor changes', () => {
    const { derive } = createSceneGraphDeriver(registry)
    const project = twoFloors()
    const first = nodesOf(derive(project), porchKind)

    const second = nodesOf(
      derive(withFloor(project, FIRST, { elevation: RAISED_ELEVATION_MM })),
      porchKind,
    )

    expect(second[0]).not.toBe(first[0])
    expect(second[2]).toBe(first[2])
  })

  it('gives a new node after the default ceiling height of the floor changes', () => {
    const { derive } = createSceneGraphDeriver(registry)
    const project = twoFloors()
    const first = nodesOf(derive(project), porchKind)

    const second = nodesOf(
      derive(withFloor(project, FIRST, { defaultCeilingHeight: TALLER_CEILING_MM })),
      porchKind,
    )

    expect(second[0]).not.toBe(first[0])
    expect(second[2]).toBe(first[2])
  })

  it('gives a new node after the grade of the site changes', () => {
    const { derive } = createSceneGraphDeriver(registry)
    const project = twoFloors()
    const first = nodesOf(derive(project), porchKind)

    const second = nodesOf(
      derive({ ...project, site: { gradeElevation: LOWERED_GRADE_MM } }),
      porchKind,
    )

    expect(second).toHaveLength(3)
    second.forEach((node, index) => expect(node).not.toBe(first[index]))
  })

  it('gives a node with the new floor id when an unchanged porch moves to a floor with the same elevation and ceiling', () => {
    const { derive } = createSceneGraphDeriver(registry)
    const porch = samplePorch({ id: 'porch-a' })
    const before = projectOf([floorOf(FIRST, [porch]), floorOf(SECOND, [])])
    const after = projectOf([floorOf(FIRST, []), floorOf(SECOND, [porch])])
    const first = nodesOf(derive(before), porchKind)

    const second = nodesOf(derive(after), porchKind)

    expect(second).toHaveLength(1)
    expect(second[0]?.floorId).toBe(SECOND)
    expect(second[0]).not.toBe(first[0])
  })

  it('shares no cache between two derivers made by the kind', () => {
    const project = twoFloors()
    const one = porchKind.createNodeDeriver()
    const other = porchKind.createNodeDeriver()

    const fromOne = one(project, NO_DERIVATION_CONTEXT)
    const fromOther = other(project, NO_DERIVATION_CONTEXT)

    expect(fromOther).toEqual(fromOne)
    expect(fromOther).not.toBe(fromOne)
    fromOther.forEach((node, index) => expect(node).not.toBe(fromOne[index]))
    expect(one(project, NO_DERIVATION_CONTEXT)).toBe(fromOne)
  })
})

describe('scopeSceneGraph with porches', () => {
  it('keeps the porch nodes of the kept floor only', () => {
    const graph = deriveSceneGraph(twoFloors(), registry)

    const scoped = scopeSceneGraph(graph, (floorId) => floorId === FIRST)

    expect(nodesOf(scoped, porchKind).map((node) => node.element.id)).toEqual([
      'porch-a',
      'porch-b',
    ])
  })

  it('leaves the porch kind out of a scope that keeps no floor with a porch', () => {
    const project = projectOf([floorOf(FIRST, []), floorOf(SECOND, porchesOf('porch-c'))])

    const graph = deriveSceneGraph(project, registry)

    const scoped = scopeSceneGraph(graph, (id) => id === FIRST)

    expect(nodesOf(graph, porchKind)).toHaveLength(1)
    expect('porch' in scoped.elements).toBe(false)
  })
})
