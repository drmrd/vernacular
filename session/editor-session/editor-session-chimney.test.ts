import { describe, expect, it } from 'vitest'
import {
  NO_ROOF_OVER,
  addWall,
  chimneyKind,
  createChimney,
  createEmptyProject,
  createFloor,
  deriveChimneyNodes,
  nodesOf,
  type Project,
} from '../../core'
import { createEditorSession } from './editor-session'

const FIRST = 'floor-first'
const SECOND = 'floor-second'
const SECOND_ELEVATION = 3000

function houseWithStackAcrossTwoFloors(): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  project.floors = [
    createFloor('First', { id: FIRST, elevation: 0 }),
    createFloor('Second', { id: SECOND, elevation: SECOND_ELEVATION }),
  ]
  project.chimneys = [
    createChimney({ id: 'stack', position: { x: 1000, y: 1000 }, baseFloorId: FIRST }),
  ]
  return project
}

describe('the scene graph of an editor session with a chimney stack', () => {
  it('holds the stack nodes at the chimney kind and not in a chimneys field', () => {
    const project = houseWithStackAcrossTwoFloors()
    const session = createEditorSession(project)

    const graph = session.getSceneGraph()

    expect(nodesOf(graph, chimneyKind)).toHaveLength(2)
    expect(nodesOf(graph, chimneyKind)).toEqual(deriveChimneyNodes(project, NO_ROOF_OVER))
    expect('chimneys' in graph).toBe(false)
  })

  it('keeps the chimney array after an edit that touches no stack', () => {
    const session = createEditorSession(houseWithStackAcrossTwoFloors())
    const before = session.getSceneGraph()

    session.dispatch(addWall(FIRST, { x: 0, y: 0 }, { x: 500, y: 0 }))
    const after = session.getSceneGraph()

    expect(after).not.toBe(before)
    expect(nodesOf(before, chimneyKind).length).toBeGreaterThan(0)
    expect(nodesOf(after, chimneyKind)).toBe(nodesOf(before, chimneyKind))
  })
})
