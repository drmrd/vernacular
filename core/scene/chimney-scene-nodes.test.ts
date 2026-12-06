import { describe, expect, it } from 'vitest'
import { chimneyFootprintCorners } from '../chimney/chimney-footprint'
import { createChimney, createEmptyProject, createFloor, createWall } from '../model/factories'
import type { Chimney, Project } from '../model/types'
import {
  CHIMNEY_CAP_HEIGHT_MM,
  CHIMNEY_CAP_OVERHANG_MM,
  CHIMNEY_NODE_PREFIX,
  chimneySelectionId,
  deriveChimneyNodes,
  type ChimneySceneNode,
} from './chimney-scene-node'
import { deriveSceneGraph } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'
import { sceneGraphHasGeometry } from './scene-graph-empty'
import { sceneGraphForFloor } from './scene-graph-for-floor'
import { emptySceneGraph } from './scene-graph-test-fixtures'

const FIRST = 'floor-first'
const SECOND = 'floor-second'
const THIRD = 'floor-third'
const CEILING = 2700
const SECOND_ELEVATION = 3000
const THIRD_ELEVATION = 6000
const GRADE = -450
const HEIGHT_ABOVE_ROOF = 914
const ROOF_HEIGHT = 4200
const NO_ROOF = () => undefined

function stackOn(baseFloorId: string, overrides: Partial<Chimney> = {}): Chimney {
  return {
    ...createChimney({
      id: 'stack',
      position: { x: 1000, y: 1000 },
      width: 600,
      depth: 400,
      baseFloorId,
      heightAboveRoof: HEIGHT_ABOVE_ROOF,
    }),
    ...overrides,
  }
}

function threeFloorProject(chimneys: Chimney[] = [stackOn(FIRST)]): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  project.floors = [
    createFloor('First', { id: FIRST, elevation: 0, defaultCeilingHeight: CEILING }),
    createFloor('Second', {
      id: SECOND,
      elevation: SECOND_ELEVATION,
      defaultCeilingHeight: CEILING,
    }),
    createFloor('Third', { id: THIRD, elevation: THIRD_ELEVATION, defaultCeilingHeight: CEILING }),
  ]
  project.site = { gradeElevation: GRADE }
  project.chimneys = chimneys
  return project
}

function span(node: ChimneySceneNode): [string, number, number] {
  return [node.floorId, node.bottom, node.top]
}

describe('chimney scene node ids', () => {
  it('names the selection of a whole stack by its chimney id', () => {
    expect(CHIMNEY_NODE_PREFIX).toBe('chimney:')
    expect(chimneySelectionId('stack')).toBe('chimney:stack')
  })

  it('gives each segment an id made of the chimney id and its floor id', () => {
    const nodes = deriveChimneyNodes(threeFloorProject(), NO_ROOF)

    expect(nodes.map((node) => node.id)).toEqual([
      `chimney:stack:${FIRST}`,
      `chimney:stack:${SECOND}`,
      `chimney:stack:${THIRD}`,
    ])
  })
})

describe('deriveChimneyNodes', () => {
  it('measures each segment from its own floor and ends the stack at the top of the cap', () => {
    const nodes = deriveChimneyNodes(threeFloorProject(), NO_ROOF)

    expect(nodes.map(span)).toEqual([
      [FIRST, GRADE, SECOND_ELEVATION],
      [SECOND, 0, SECOND_ELEVATION],
      [THIRD, 0, CEILING + HEIGHT_ABOVE_ROOF],
    ])
  })

  it('puts the cap on the last segment only', () => {
    const nodes = deriveChimneyNodes(threeFloorProject(), NO_ROOF)

    expect(nodes.map((node) => node.cap)).toEqual([
      undefined,
      undefined,
      { height: CHIMNEY_CAP_HEIGHT_MM, overhang: CHIMNEY_CAP_OVERHANG_MM },
    ])
  })

  it('carries the footprint corners, the paint surface, and whether a roof is over the stack', () => {
    const stack = stackOn(FIRST)

    const [first] = deriveChimneyNodes(threeFloorProject([stack]), NO_ROOF)
    const [underRoof] = deriveChimneyNodes(threeFloorProject([stack]), () => ROOF_HEIGHT)

    expect(first).toMatchObject({
      kind: 'chimney',
      chimneyId: 'stack',
      corners: chimneyFootprintCorners(stack),
      surface: { kind: 'chimney', chimneyId: 'stack' },
      roofOver: false,
    })
    expect(underRoof?.roofOver).toBe(true)
  })

  it('follows a roof over the stack and leaves out the floors above its top', () => {
    const nodes = deriveChimneyNodes(threeFloorProject(), () => ROOF_HEIGHT)

    expect(nodes.map(span)).toEqual([
      [FIRST, GRADE, SECOND_ELEVATION],
      [SECOND, 0, ROOF_HEIGHT + HEIGHT_ABOVE_ROOF - SECOND_ELEVATION],
    ])
    expect(nodes[1]?.cap).toEqual({
      height: CHIMNEY_CAP_HEIGHT_MM,
      overhang: CHIMNEY_CAP_OVERHANG_MM,
    })
  })

  it('gives no node to the floors below the base floor', () => {
    const nodes = deriveChimneyNodes(threeFloorProject([stackOn(SECOND)]), NO_ROOF)

    expect(nodes.map(span)).toEqual([
      [SECOND, 0, SECOND_ELEVATION],
      [THIRD, 0, CEILING + HEIGHT_ABOVE_ROOF],
    ])
  })

  it('gives a node to the base floor only among floors at its own elevation', () => {
    const project = threeFloorProject()
    project.floors.splice(1, 0, createFloor('Annex', { id: 'floor-annex', elevation: 0 }))

    const nodes = deriveChimneyNodes(project, NO_ROOF)

    expect(nodes.map((node) => node.floorId)).toEqual([FIRST, SECOND, THIRD])
  })

  it('keeps one node on the base floor when the top falls to the bottom', () => {
    const project = threeFloorProject([stackOn(SECOND, { heightAboveRoof: 0 })])

    const nodes = deriveChimneyNodes(project, () => 100)

    expect(nodes.map(span)).toEqual([[SECOND, 0, 0]])
  })
})

describe('the chimneys of a scene graph', () => {
  it('holds the nodes of every floor the stack crosses', () => {
    const graph = deriveSceneGraph(threeFloorProject())

    expect(graph.chimneys?.map((node) => node.floorId)).toEqual([FIRST, SECOND, THIRD])
  })

  it('narrows to the nodes of the active floor', () => {
    const graph = deriveSceneGraph(threeFloorProject())

    const narrowed = sceneGraphForFloor(graph, SECOND)

    expect(narrowed.chimneys?.map(span)).toEqual([[SECOND, 0, SECOND_ELEVATION]])
  })

  it('has no chimneys key for a project with no stack', () => {
    const project = threeFloorProject()
    delete project.chimneys

    expect('chimneys' in deriveSceneGraph(project)).toBe(false)
    expect('chimneys' in createSceneGraphDeriver()(project)).toBe(false)
  })

  it('has no chimneys key once the last stack is removed', () => {
    const project = threeFloorProject([])

    expect('chimneys' in deriveSceneGraph(project)).toBe(false)
  })

  it('counts a graph holding only a chimney node as having geometry', () => {
    const [node] = deriveChimneyNodes(threeFloorProject(), NO_ROOF)

    expect(sceneGraphHasGeometry({ ...emptySceneGraph(), chimneys: node ? [node] : [] })).toBe(true)
  })
})

describe('createSceneGraphDeriver chimneys', () => {
  it('derives the same nodes as the pure projection', () => {
    const project = threeFloorProject()

    expect(createSceneGraphDeriver()(project).chimneys).toEqual(deriveSceneGraph(project).chimneys)
  })

  it('returns the same array after an unrelated wall is added', () => {
    const derive = createSceneGraphDeriver()
    const project = threeFloorProject()
    const first = derive(project)

    const withWall = {
      ...project,
      floors: project.floors.map((floor) =>
        floor.id === FIRST
          ? { ...floor, walls: [createWall({ x: 0, y: 0 }, { x: 1000, y: 0 }, { id: 'wall' })] }
          : floor,
      ),
    }

    expect(derive(withWall).chimneys).toBe(first.chimneys)
  })

  it.each([
    ['a floor elevation', (project: Project) => withFloor(project, SECOND, { elevation: 3100 })],
    [
      'a ceiling height',
      (project: Project) => withFloor(project, THIRD, { defaultCeilingHeight: 2800 }),
    ],
    ['the grade', (project: Project) => ({ ...project, site: { gradeElevation: -500 } })],
    ['a stack', (project: Project) => ({ ...project, chimneys: [stackOn(FIRST, { width: 700 })] })],
  ])('returns a new array after %s changes', (_change, edit) => {
    const derive = createSceneGraphDeriver()
    const project = threeFloorProject()
    const first = derive(project)

    const second = derive(edit(project))

    expect(second.chimneys).not.toBe(first.chimneys)
  })
})

function withFloor(
  project: Project,
  floorId: string,
  changes: Partial<Project['floors'][number]>,
): Project {
  return {
    ...project,
    floors: project.floors.map((floor) =>
      floor.id === floorId ? { ...floor, ...changes } : floor,
    ),
  }
}
