import { describe, expect, it } from 'vitest'
import { BUILTIN_ELEMENT_KINDS } from '../elements/builtin-kinds'
import { createElementKindRegistry } from '../elements/element-kind'
import { expectKindToCarry } from '../elements/element-kind-test-support'
import type { Floor, Project } from '../model/types'
import { samplePorch } from '../porch/porch-samples-test-support'
import { HIP_KINDS, sampleRoof } from '../roof/roof-samples-test-support'
import { chimneyKind } from './chimney-kind'
import { dimensionHit } from './dimension-hit'
import { dimensionKind } from './dimension-kind'
import { dimensionLabel } from './dimension-label'
import { furnitureHit } from './furniture-hit'
import { furnitureKind } from './furniture-kind'
import { furnitureLabel } from './furniture-label'
import { nodesOf } from './nodes-of'
import { openingHit } from './opening-hit'
import { openingKind } from './opening-kind'
import { openingLabel } from './opening-label'
import { porchKind } from './porch-kind'
import { roofKind } from './roof-kind'
import { roomHit } from './room-hit'
import { roomKind } from './room-kind'
import { roomLabel } from './room-label'
import { deriveSceneGraph } from './scene-graph'
import { twoStoreyProject, withGround } from './scene-graph-parity-fixtures'
import { stairHit } from './stair-hit'
import { stairKind } from './stair-kind'
import { stairLabel } from './stair-label'
import { underlayHit } from './underlay-hit'
import { underlayKind } from './underlay-kind'
import { underlayLabel } from './underlay-label'
import { wallHit } from './wall-hit'
import { wallKind } from './wall-kind'
import { wallLabel } from './wall-label'

const SLIVER_LENGTH_MM = 1000
const SLIVER_HEIGHT_MM = 0.1

const graph = deriveSceneGraph(twoStoreyProject())

/** A roof that the rules accept but that is too thin to have a face. */
function thinRoof() {
  return sampleRoof(HIP_KINDS, {
    id: 'roof-thin',
    outline: [
      { id: 'a', start: { x: 0, y: 0 }, kind: 'gable' },
      { id: 'b', start: { x: SLIVER_LENGTH_MM, y: 0 }, kind: 'eave' },
      { id: 'c', start: { x: SLIVER_LENGTH_MM / 2, y: SLIVER_HEIGHT_MM }, kind: 'eave' },
    ],
    overhang: 0,
    rakeOverhang: 0,
  })
}

/** Every kind once, a roof the rules reject, the thin roof, and a porch the rules reject. */
function projectWithEveryKindAndTheEdgeCases(): Project {
  return withGround(twoStoreyProject(), (ground: Floor) => ({
    ...ground,
    roofs: [
      sampleRoof(HIP_KINDS, { id: 'roof-good' }),
      sampleRoof(HIP_KINDS, { id: 'roof-flat', pitch: 0 }),
      thinRoof(),
    ],
    porches: [
      samplePorch({ id: 'porch-good' }),
      samplePorch({ id: 'porch-bad', railing: { height: 0 } }),
    ],
  }))
}

describe('the older element kinds', () => {
  it('carries the hit fields and the label of a wall', () => {
    expectKindToCarry({ kind: wallKind, hit: wallHit, label: wallLabel, nodes: graph.walls })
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
    })
  })

  it('carries the hit fields and the label of a dimension', () => {
    expectKindToCarry({
      kind: dimensionKind,
      hit: dimensionHit,
      label: dimensionLabel,
      nodes: graph.dimensions,
    })
  })

  it('carries the hit fields and the label of a stair', () => {
    expectKindToCarry({ kind: stairKind, hit: stairHit, label: stairLabel, nodes: graph.stairs })
  })

  it('carries the hit fields and the label of a piece of furniture', () => {
    expectKindToCarry({
      kind: furnitureKind,
      hit: furnitureHit,
      label: furnitureLabel,
      nodes: graph.furniture,
    })
  })

  it('carries the hit fields and the label of an underlay', () => {
    expectKindToCarry({
      kind: underlayKind,
      hit: underlayHit,
      label: underlayLabel,
      nodes: graph.underlays,
    })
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

    expect(kindsWithoutNodes).toEqual([])
    expect(unbounded).toEqual([])
  })
})
