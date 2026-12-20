import { describe, expect, it } from 'vitest'
import type { Project } from '../model/types'
import { chainProject, roofMoved } from './overlapping-roof-bodies-test-support'
import { roofKind } from './roof-kind'
import type { RoofSceneNode } from './roof-scene-node'

const NO_PLAN_GEOMETRY = { planGeometry: [] }
/** Moves roof-c north by 1000 mm: it still overlaps roof-b, which stands on y from 0 to 6000. */
const C_SHIFT_MM = 1000

/** The project with roof-c moved and every other roof left as it was, the same objects. */
function withCMoved(project: Project): Project {
  const [floor] = project.floors
  if (floor === undefined) throw new Error('no floor')
  const roofs = (floor.roofs ?? []).map((roof) =>
    roof.id === 'roof-c' ? roofMoved(roof, roof.id, { x: 0, y: C_SHIFT_MM }) : roof,
  )
  return { ...project, floors: [{ ...floor, roofs }, ...project.floors.slice(1)] }
}

function byId(nodes: readonly RoofSceneNode[], roofId: string): RoofSceneNode {
  const node = nodes.find((candidate) => candidate.roofId === roofId)
  if (node === undefined) throw new Error(`no roof node ${roofId}`)
  return node
}

describe('reusing the roof nodes of a chain of roofs when the last one moves', () => {
  const derive = roofKind.createNodeDeriver()
  const project = chainProject()
  const before = derive(project, NO_PLAN_GEOMETRY)
  const after = derive(withCMoved(project), NO_PLAN_GEOMETRY)

  it('keeps the node of the first roof, which does not overlap the one that moved', () => {
    expect(byId(after, 'roof-a')).toBe(byId(before, 'roof-a'))
  })

  it('gives new nodes to the roof that moved and the one it overlaps', () => {
    expect(byId(after, 'roof-c')).not.toBe(byId(before, 'roof-c'))
    expect(byId(after, 'roof-b')).not.toBe(byId(before, 'roof-b'))
  })
})
