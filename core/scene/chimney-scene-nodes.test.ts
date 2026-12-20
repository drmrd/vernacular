import { describe, expect, it } from 'vitest'
import { chimneyFootprintCorners } from '../chimney/chimney-footprint'
import { snapPointToDerivedGrid } from '../geometry/tolerance'
import { createChimney, createEmptyProject, createFloor, createWall } from '../model/factories'
import type { Chimney, Floor, Project } from '../model/types'
import {
  CHIMNEY_CAP_HEIGHT_MM,
  CHIMNEY_CAP_OVERHANG_MM,
  CHIMNEY_NODE_PREFIX,
  chimneySelectionId,
  deriveChimneyNodes,
  type ChimneySceneNode,
} from './chimney-scene-node'
import { chimneyKind } from './chimney-kind'
import { nodesOf } from './nodes-of'
import { deriveSceneGraph } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'
import { sceneGraphHasGeometry } from './scene-graph-empty'
import { sceneGraphForFloor } from './scene-graph-for-floor'
import { sceneGraph } from './scene-node-test-support'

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
const ROTATED_DEGREES = 30
const BASEMENT_ELEVATION = -3000
const SUB_BASEMENT_ELEVATION = -6000
const SHORT_LAST_SEGMENT = 50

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

  it('snaps the corners of a rotated stack to the derived coordinate grid', () => {
    const stack = stackOn(FIRST, { rotation: ROTATED_DEGREES })
    const raw = chimneyFootprintCorners(stack)

    const [node] = deriveChimneyNodes(threeFloorProject([stack]), NO_ROOF)

    expect(node?.corners).toEqual(raw.map(snapPointToDerivedGrid))
    expect(node?.corners).not.toEqual(raw)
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

  it('keeps one node, without a cap, on the base floor when the top falls to the bottom', () => {
    const project = threeFloorProject([stackOn(SECOND, { heightAboveRoof: 0 })])

    const nodes = deriveChimneyNodes(project, () => 100)

    expect(nodes.map(span)).toEqual([[SECOND, 0, 0]])
    expect(nodes[0]).not.toHaveProperty('cap')
  })

  it('shortens the cap to fit a last segment shorter than the cap', () => {
    const project = threeFloorProject([stackOn(FIRST, { heightAboveRoof: 0 })])

    const nodes = deriveChimneyNodes(project, () => THIRD_ELEVATION + SHORT_LAST_SEGMENT)

    expect(nodes.map(span).at(-1)).toEqual([THIRD, 0, SHORT_LAST_SEGMENT])
    expect(nodes.at(-1)?.cap).toEqual({
      height: SHORT_LAST_SEGMENT,
      overhang: CHIMNEY_CAP_OVERHANG_MM,
    })
  })
})

describe('deriveChimneyNodes over unusual floor lists', () => {
  it('orders the segments by floor elevation whatever the order of the floor list', () => {
    const project = threeFloorProject()
    const [first, second, third] = project.floors
    project.floors = [third!, first!, second!]

    const nodes = deriveChimneyNodes(project, NO_ROOF)

    expect(nodes.map(span)).toEqual([
      [FIRST, GRADE, SECOND_ELEVATION],
      [SECOND, 0, SECOND_ELEVATION],
      [THIRD, 0, CEILING + HEIGHT_ABOVE_ROOF],
    ])
  })

  it('climbs from a sub-basement through floors appended after the upper floors', () => {
    const project = threeFloorProject([stackOn('floor-sub-basement')])
    project.floors = [
      ...project.floors.slice(0, 2),
      createFloor('Basement', {
        id: 'floor-basement',
        elevation: BASEMENT_ELEVATION,
        defaultCeilingHeight: CEILING,
      }),
      createFloor('Sub-basement', {
        id: 'floor-sub-basement',
        elevation: SUB_BASEMENT_ELEVATION,
        defaultCeilingHeight: CEILING,
      }),
    ]

    const nodes = deriveChimneyNodes(project, NO_ROOF)

    expect(nodes.map((node) => node.floorId)).toEqual([
      'floor-sub-basement',
      'floor-basement',
      FIRST,
      SECOND,
    ])
    expect(nodes.slice(1).map(span)).toEqual([
      ['floor-basement', 0, -BASEMENT_ELEVATION],
      [FIRST, 0, SECOND_ELEVATION],
      [SECOND, 0, CEILING + HEIGHT_ABOVE_ROOF],
    ])
    expect(nodes.every((node) => node.top > node.bottom)).toBe(true)
  })

  it('gives only the first of several floors at one elevation above the base a node', () => {
    const project = threeFloorProject()
    project.floors.splice(
      1,
      0,
      createFloor('Annex', { id: 'floor-annex', elevation: SECOND_ELEVATION }),
    )

    const nodes = deriveChimneyNodes(project, NO_ROOF)

    expect(nodes.map(span)).toEqual([
      [FIRST, GRADE, SECOND_ELEVATION],
      ['floor-annex', 0, SECOND_ELEVATION],
      [THIRD, 0, CEILING + HEIGHT_ABOVE_ROOF],
    ])
  })

  it('skips a stack whose base floor does not exist and still derives the others', () => {
    const project = threeFloorProject([stackOn('floor-missing', { id: 'lost' }), stackOn(FIRST)])

    const chimneyIds = (nodes: readonly ChimneySceneNode[] | undefined) => [
      ...new Set(nodes?.map((node) => node.chimneyId)),
    ]

    expect(chimneyIds(deriveChimneyNodes(project, NO_ROOF))).toEqual(['stack'])
    expect(chimneyIds(nodesOf(deriveSceneGraph(project), chimneyKind))).toEqual(['stack'])
    const { derive } = createSceneGraphDeriver()
    expect(chimneyIds(nodesOf(derive(project), chimneyKind))).toEqual(['stack'])
  })
})

describe('the chimneys of a scene graph', () => {
  it('holds the nodes of every floor the stack crosses', () => {
    const graph = deriveSceneGraph(threeFloorProject())

    expect(nodesOf(graph, chimneyKind).map((node) => node.floorId)).toEqual([FIRST, SECOND, THIRD])
  })

  it('narrows to the nodes of the active floor', () => {
    const graph = deriveSceneGraph(threeFloorProject())

    const narrowed = sceneGraphForFloor(graph, SECOND)

    expect(nodesOf(narrowed, chimneyKind).map(span)).toEqual([[SECOND, 0, SECOND_ELEVATION]])
  })

  it('has no chimney kind for a project with no stack', () => {
    const project = threeFloorProject()
    delete project.chimneys

    expect('chimney' in deriveSceneGraph(project).elements).toBe(false)
    expect('chimney' in createSceneGraphDeriver().derive(project).elements).toBe(false)
  })

  it('has no chimney kind for an empty stack list', () => {
    const project = threeFloorProject([])

    expect('chimney' in deriveSceneGraph(project).elements).toBe(false)
  })

  it('counts a graph holding only a chimney node as having geometry', () => {
    const [node] = deriveChimneyNodes(threeFloorProject(), NO_ROOF)
    expect(node).toBeDefined()

    expect(sceneGraphHasGeometry(sceneGraph({ elements: { chimney: [node!] } }))).toBe(true)
  })
})

describe('createSceneGraphDeriver chimneys', () => {
  it('derives the same nodes as the pure projection', () => {
    const project = threeFloorProject()

    expect(nodesOf(createSceneGraphDeriver().derive(project), chimneyKind)).toEqual(
      nodesOf(deriveSceneGraph(project), chimneyKind),
    )
  })

  it('returns the same array after an unrelated wall is added', () => {
    const { derive } = createSceneGraphDeriver()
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

    expect(nodesOf(derive(withWall), chimneyKind)).toBe(nodesOf(first, chimneyKind))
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
    const { derive } = createSceneGraphDeriver()
    const project = threeFloorProject()
    const first = derive(project)

    const edited = edit(project)

    const second = derive(edited)

    expect(nodesOf(second, chimneyKind)).not.toBe(nodesOf(first, chimneyKind))
    expect(nodesOf(second, chimneyKind)).toEqual(nodesOf(deriveSceneGraph(edited), chimneyKind))
  })
})

function withFloor(project: Project, floorId: string, changes: Partial<Floor>): Project {
  return {
    ...project,
    floors: project.floors.map((floor) =>
      floor.id === floorId ? { ...floor, ...changes } : floor,
    ),
  }
}
