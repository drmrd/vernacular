import { describe, expect, it } from 'vitest'
import { createElementKindRegistry } from '../elements/element-kind'
import type { Project } from '../model/types'
import { mainRoof, oneStory } from '../roof/joined-roof-samples-test-support'
import { teePorch, wrapAroundPorch } from '../porch/porch-inside-corner-samples-test-support'
import { nodesAmongAllBodies } from './overlapping-roof-bodies-reference-test-support'
import {
  HAIR_APART_WITHOUT_OVERHANGS,
  JOIN_SCENARIOS,
  projectOf,
} from './overlapping-roof-bodies-test-support'
import { nodesOf } from './nodes-of'
import { porchKind } from './porch-kind'
import { roofKind } from './roof-kind'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const registry = createElementKindRegistry([roofKind, porchKind])

/** Joining each of 20 roofs with the other 19 takes seconds, and longer on a busy machine. */
const EVERY_BODY_TIMEOUT_MS = 60_000

const PROJECTS: readonly (readonly [string, Project])[] = [
  ...JOIN_SCENARIOS.map((scenario) => [scenario.name, scenario.project] as const),
  [
    'roofs without overhangs a hair apart, less than the geometry tolerance',
    HAIR_APART_WITHOUT_OVERHANGS,
  ],
  [
    'a wrap-around porch of two roof bodies along the house roof',
    projectOf(oneStory([mainRoof()], [wrapAroundPorch()])),
  ],
  [
    'a T porch of two roof bodies along the house roof',
    projectOf(oneStory([mainRoof()], [teePorch(8000)])),
  ],
]

describe('the nodes of roofs and porches joined with the bodies that overlap them', () => {
  it.each(PROJECTS)(
    'equal the nodes joined with every body: %s',
    (_name, project) => {
      const graph = createSceneGraphDeriver(registry).derive(project)
      const all = nodesAmongAllBodies(project)
      const roofs = nodesOf(graph, roofKind)
      const porches = nodesOf(graph, porchKind)

      expect(roofs.map((node) => node.roofId)).toStrictEqual([...all.roofs.keys()])
      expect(porches.map((node) => node.id)).toStrictEqual(
        [...all.porches.keys()].map((id) => `porch:${id}`),
      )
      for (const node of roofs) expect(node).toStrictEqual(all.roofs.get(node.roofId))
      for (const node of porches) {
        expect(node).toStrictEqual(all.porches.get(node.id.replace(/^porch:/, '')))
      }
    },
    EVERY_BODY_TIMEOUT_MS,
  )
})
