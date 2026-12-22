import { createEmptyProject } from '../model/factories'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import type { Project } from '../model/types'
import { oneStory } from '../roof/joined-roof-samples-test-support'
import { porchKind } from './porch-kind'
import type { PorchSceneNode } from './porch-scene-node'
import { roofKind } from './roof-kind'
import type { RoofSceneNode } from './roof-scene-node'

const NO_PLAN_GEOMETRY = { planGeometry: [] }

/** A project with one floor that holds the given roofs and porches. */
export function projectOf(roofs: Roof[], porches: Porch[]): Project {
  const empty = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return { ...empty, ...oneStory(roofs, porches) }
}

/** The same project with the roof or porch replaced by the changed one. */
export function withChanged(project: Project, changed: { roof?: Roof; porch?: Porch }): Project {
  const [floor] = project.floors
  if (floor === undefined) throw new Error('no floor')
  const roofs = (floor.roofs ?? []).map((roof) =>
    roof.id === changed.roof?.id ? changed.roof : roof,
  )
  const porches = (floor.porches ?? []).map((porch) =>
    porch.id === changed.porch?.id ? changed.porch : porch,
  )
  return { ...project, floors: [{ ...floor, roofs, porches }, ...project.floors.slice(1)] }
}

/** The porch nodes of two projects derived one after the other by the same deriver. */
export function porchNodesTwice(first: Project, second: Project) {
  const derive = porchKind.createNodeDeriver()
  return { before: derive(first, NO_PLAN_GEOMETRY), after: derive(second, NO_PLAN_GEOMETRY) }
}

/** The roof nodes of two projects derived one after the other by the same deriver. */
export function roofNodesTwice(first: Project, second: Project) {
  const derive = roofKind.createNodeDeriver()
  return { before: derive(first, NO_PLAN_GEOMETRY), after: derive(second, NO_PLAN_GEOMETRY) }
}

export function porchNodeOfId(nodes: readonly PorchSceneNode[], porchId: string): PorchSceneNode {
  const node = nodes.find((candidate) => candidate.id === `porch:${porchId}`)
  if (node === undefined) throw new Error(`no porch node ${porchId}`)
  return node
}

export function roofNodeOfId(nodes: readonly RoofSceneNode[], roofId: string): RoofSceneNode {
  const node = nodes.find((candidate) => candidate.roofId === roofId)
  if (node === undefined) throw new Error(`no roof node ${roofId}`)
  return node
}

/** The roof node of a porch that stands alone in a project. */
export function porchRoofNodeOf(porch: Porch): RoofSceneNode {
  const project = projectOf([], [porch])
  const roof = porchNodeOfId(porchNodesTwice(project, project).after, porch.id).roof
  if (roof === undefined) throw new Error(`the porch ${porch.id} has no roof node`)
  return roof
}
