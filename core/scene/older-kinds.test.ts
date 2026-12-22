import { describe, expect, it } from 'vitest'
import { sampleBay } from '../bay/bay-test-support'
import { BUILTIN_ELEMENT_KINDS } from '../elements/builtin-kinds'
import { createElementKindRegistry, type ElementKind } from '../elements/element-kind'
import { expectKindToCarry } from '../elements/element-kind-test-support'
import type { ElementSceneNode } from '../elements/element-scene-node'
import type { Floor, Project } from '../model/types'
import { samplePorch } from '../porch/porch-samples-test-support'
import { HIP_KINDS, sampleRoof, sampleRoofTooThinForAFace } from '../roof/roof-samples-test-support'
import { bayKind } from './bay-kind'
import { chimneyKind } from './chimney-kind'
import { dimensionEdit } from './dimension-edit'
import { dimensionHit } from './dimension-hit'
import { DIMENSION_KIND_ID, dimensionKind } from './dimension-kind'
import { dimensionLabel } from './dimension-label'
import { furnitureEdit } from './furniture-edit'
import { furnitureHit } from './furniture-hit'
import { FURNITURE_KIND_ID, furnitureKind } from './furniture-kind'
import { furnitureLabel } from './furniture-label'
import { nodesOf } from './nodes-of'
import { openingEdit } from './opening-edit'
import { openingHit } from './opening-hit'
import { OPENING_KIND_ID, openingKind } from './opening-kind'
import { openingLabel } from './opening-label'
import { porchKind } from './porch-kind'
import { roofKind } from './roof-kind'
import { roomHit } from './room-hit'
import { ROOM_KIND_ID, roomKind } from './room-kind'
import { roomLabel } from './room-label'
import { deriveSceneGraph } from './scene-graph'
import { twoStoreyProject, withGround } from './scene-graph-parity-fixtures'
import { stairEdit } from './stair-edit'
import { stairHit } from './stair-hit'
import { STAIR_KIND_ID, stairKind } from './stair-kind'
import { stairLabel } from './stair-label'
import { underlayEdit } from './underlay-edit'
import { underlayHit } from './underlay-hit'
import { UNDERLAY_KIND_ID, underlayKind } from './underlay-kind'
import { underlayLabel } from './underlay-label'
import { wallEdit } from './wall-edit'
import { wallHit } from './wall-hit'
import { WALL_KIND_ID, wallKind } from './wall-kind'
import { wallLabel } from './wall-label'

const graph = deriveSceneGraph(twoStoreyProject())

function expectIdAndNoPlanPrimitives<Node extends ElementSceneNode>(parts: {
  kind: ElementKind<Node>
  kindId: string
  literal: string
  nodes: readonly Node[]
}): void {
  const { kind, kindId, literal, nodes } = parts
  expect(kind.id).toBe(kindId)
  expect(kind.id).toBe(literal)
  expect(nodes.length).toBeGreaterThan(0)
  for (const node of nodes) {
    expect(kind.planPrimitives(node, { floorId: node.floorId })).toEqual([])
  }
}

/**
 * Every kind once, a roof the rules reject, the thin roof, a porch the rules reject, and a bay too
 * wide for its wall, which is set aside.
 */
function projectWithEveryKindAndTheEdgeCases(): Project {
  return withGround(twoStoreyProject(), (ground: Floor) => ({
    ...ground,
    roofs: [
      sampleRoof(HIP_KINDS, { id: 'roof-good' }),
      sampleRoof(HIP_KINDS, { id: 'roof-flat', pitch: 0 }),
      sampleRoofTooThinForAFace(),
    ],
    porches: [
      samplePorch({ id: 'porch-good' }),
      samplePorch({ id: 'porch-bad', railing: { height: 0 } }),
    ],
    bays: [
      sampleBay({ id: 'bay-good', hostWallId: 'w-north', position: 2000, side: 'negative' }),
      sampleBay({ id: 'bay-set-aside', hostWallId: 'w-east', position: 1500, width: 7800 }),
    ],
  }))
}

describe('the older element kinds', () => {
  it('carries the hit fields and the label of a wall', () => {
    expectKindToCarry({
      kind: wallKind,
      hit: wallHit,
      label: wallLabel,
      nodes: graph.walls,
      edit: wallEdit,
    })
  })

  it('carries the hit fields and the label of a room', () => {
    expectKindToCarry({ kind: roomKind, hit: roomHit, label: roomLabel, nodes: graph.rooms })
  })

  it('carries the hit fields and the label of an opening', () => {
    expectKindToCarry({
      kind: openingKind,
      hit: openingHit,
      label: openingLabel,
      nodes: graph.openings,
      edit: openingEdit,
    })
  })

  it('carries the hit fields and the label of a dimension', () => {
    expectKindToCarry({
      kind: dimensionKind,
      hit: dimensionHit,
      label: dimensionLabel,
      nodes: graph.dimensions,
      edit: dimensionEdit,
    })
  })

  it('carries the hit fields and the label of a stair', () => {
    expectKindToCarry({
      kind: stairKind,
      hit: stairHit,
      label: stairLabel,
      nodes: graph.stairs,
      edit: stairEdit,
    })
  })

  it('carries the hit fields and the label of a piece of furniture', () => {
    expectKindToCarry({
      kind: furnitureKind,
      hit: furnitureHit,
      label: furnitureLabel,
      nodes: graph.furniture,
      edit: furnitureEdit,
    })
  })

  it('carries the hit fields and the label of an underlay', () => {
    expectKindToCarry({
      kind: underlayKind,
      hit: underlayHit,
      label: underlayLabel,
      nodes: graph.underlays,
      edit: underlayEdit,
    })
  })
})

describe('the id and the plan primitives of the older kinds', () => {
  it.each([
    [
      'wall',
      () =>
        expectIdAndNoPlanPrimitives({
          kind: wallKind,
          kindId: WALL_KIND_ID,
          literal: 'wall',
          nodes: graph.walls,
        }),
    ],
    [
      'room',
      () =>
        expectIdAndNoPlanPrimitives({
          kind: roomKind,
          kindId: ROOM_KIND_ID,
          literal: 'room',
          nodes: graph.rooms,
        }),
    ],
    [
      'opening',
      () =>
        expectIdAndNoPlanPrimitives({
          kind: openingKind,
          kindId: OPENING_KIND_ID,
          literal: 'opening',
          nodes: graph.openings,
        }),
    ],
    [
      'dimension',
      () =>
        expectIdAndNoPlanPrimitives({
          kind: dimensionKind,
          kindId: DIMENSION_KIND_ID,
          literal: 'dimension',
          nodes: graph.dimensions,
        }),
    ],
    [
      'stair',
      () =>
        expectIdAndNoPlanPrimitives({
          kind: stairKind,
          kindId: STAIR_KIND_ID,
          literal: 'stair',
          nodes: graph.stairs,
        }),
    ],
    [
      'furniture',
      () =>
        expectIdAndNoPlanPrimitives({
          kind: furnitureKind,
          kindId: FURNITURE_KIND_ID,
          literal: 'furniture',
          nodes: graph.furniture,
        }),
    ],
    [
      'underlay',
      () =>
        expectIdAndNoPlanPrimitives({
          kind: underlayKind,
          kindId: UNDERLAY_KIND_ID,
          literal: 'underlay',
          nodes: graph.underlays,
        }),
    ],
  ])('names the %s kind by its id and draws no plan primitives of its own', (_name, check) => {
    check()
  })
})

describe('the scene graph with the built-in registry', () => {
  const handDerived = deriveSceneGraph(
    twoStoreyProject(),
    createElementKindRegistry([chimneyKind, roofKind, porchKind]),
  )

  it('gives the seven older kinds what the scene graph deriver gave by hand', () => {
    expect(graph.walls).toEqual(handDerived.walls)
    expect(graph.rooms).toEqual(handDerived.rooms)
    expect(graph.openings).toEqual(handDerived.openings)
    expect(graph.dimensions).toEqual(handDerived.dimensions)
    expect(graph.stairs).toEqual(handDerived.stairs)
    expect(graph.furniture).toEqual(handDerived.furniture)
    expect(graph.underlays).toEqual(handDerived.underlays)
  })

  it('holds the same array under the kind of each older kind as under its own field', () => {
    expect(nodesOf(graph, wallKind)).toBe(graph.walls)
    expect(nodesOf(graph, roomKind)).toBe(graph.rooms)
    expect(nodesOf(graph, openingKind)).toBe(graph.openings)
    expect(nodesOf(graph, dimensionKind)).toBe(graph.dimensions)
    expect(nodesOf(graph, stairKind)).toBe(graph.stairs)
    expect(nodesOf(graph, furnitureKind)).toBe(graph.furniture)
    expect(nodesOf(graph, underlayKind)).toBe(graph.underlays)
  })
})

describe('the bounds of every built-in kind', () => {
  it('are finite for every node that its deriver gives, even beside a rejected or a thin element', () => {
    const everyKind = deriveSceneGraph(projectWithEveryKindAndTheEdgeCases())
    const kindsWithoutNodes: string[] = []
    const unbounded: string[] = []

    for (const kind of BUILTIN_ELEMENT_KINDS.kinds) {
      const nodes = nodesOf(everyKind, kind)
      if (nodes.length === 0) kindsWithoutNodes.push(kind.id)
      for (const node of nodes) {
        const { min, max } = kind.bounds(node)
        const finite = [min.x, min.y, max.x, max.y].every(Number.isFinite)
        if (!finite || min.x > max.x || min.y > max.y) unbounded.push(node.id)
      }
    }

    expect(nodesOf(everyKind, bayKind).map(({ id }) => id)).toEqual([
      'bay:bay-good',
      'bay:bay-set-aside',
    ])
    expect(everyKind.walls.map(({ id }) => id)).toContain('wall:bay:bay-good:facet:1')
    expect(kindsWithoutNodes).toEqual([])
    expect(unbounded).toEqual([])
  })
})
