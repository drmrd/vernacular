// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import {
  createElementKindRegistry,
  type ElementKind,
  type ElementKindRegistry,
} from '../../elements/element-kind'
import { testElementKind } from '../../elements/element-kind-test-support'
import type { ElementSceneNode } from '../../elements/element-scene-node'
import type { PlanContext, PlanLayer, PlanPrimitive } from '../../elements/plan-primitive'
import type { Point, Project } from '../../model/types'
import { chimneyKind } from '../../scene/chimney-kind'
import type { ChimneySceneNode } from '../../scene/chimney-scene-node'
import { nodesOf } from '../../scene/nodes-of'
import { roofKind } from '../../scene/roof-kind'
import { sampleRoof } from '../../roof/roof-samples-test-support'
import { deriveSceneGraph } from '../../scene/scene-graph'
import { SvgPlanExporter } from './svg-plan-exporter'
import {
  DEFAULT_MARGIN_MM,
  FIRST_FLOOR_ID,
  SECOND_FLOOR_ID,
  createTwoFloorProject,
} from './svg-plan-exporter-test-fixtures'
import { firstFloorStack } from './svg-plan-roof-test-support'

// The inks as colors, written out so these tests pin the exact output colors
// independent of the palette module.
const WALL_POCHE = '#d9cdb4'
const WALL_INK = '#222222'
const LIGHT_LINE = '#888888'
const ELEMENT_STROKE_WIDTH = '20'
const STOREY_HEIGHT_MM = 3000
const EAVE_LIKE_LINES: ReadonlySet<string> = new Set(['eave', 'rake', 'abutment'])
const FAR_OFFSET_MM = 100_000
const MARKER_KIND_ID = 'marker'
const MARKER_NODE_ID = 'marker:m1'
const MARKER_SQUARE: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 500, y: 0 },
  { x: 500, y: 500 },
  { x: 0, y: 500 },
]

/** Two floors, a stack through both from the first, and a hip roof on the second. */
function houseWithStackAndHipRoof(): Project {
  const project = createTwoFloorProject()
  return {
    ...project,
    floors: project.floors.map((floor, index) => ({
      ...floor,
      elevation: index * STOREY_HEIGHT_MM,
      ...(floor.id === SECOND_FLOOR_ID ? { roofs: [sampleRoof()] } : {}),
    })),
    chimneys: [firstFloorStack()],
  }
}

function markerNode(floorId: string): ElementSceneNode {
  return {
    id: MARKER_NODE_ID,
    kind: MARKER_KIND_ID,
    element: { kind: MARKER_KIND_ID, id: 'm1' },
    floorId,
  }
}

/** A kind whose one node sits on `nodeFloorId` and which draws a square only for `drawnFloorId`. */
function markerKind(
  layer: PlanLayer,
  nodeFloorId: string,
  drawnFloorId = nodeFloorId,
): ElementKind {
  const square = (context: PlanContext): readonly PlanPrimitive[] =>
    context.floorId === drawnFloorId
      ? [{ shape: 'polygon', points: MARKER_SQUARE, layer, style: { stroke: 'outline' } }]
      : []
  return testElementKind({
    id: MARKER_KIND_ID,
    createNodeDeriver: () => () => [markerNode(nodeFloorId)],
    planPrimitives: (_node, context) => square(context),
  })
}

/** A kind that draws one annotation square far outside the walls of any floor. */
function farAnnotationKind(): ElementKind {
  const farSquare = MARKER_SQUARE.map((point) => ({ x: point.x + FAR_OFFSET_MM, y: point.y }))
  return testElementKind({
    id: MARKER_KIND_ID,
    createNodeDeriver: () => () => [markerNode(FIRST_FLOOR_ID)],
    planPrimitives: () => [
      { shape: 'polygon', points: farSquare, layer: 'annotation', style: { stroke: 'outline' } },
    ],
  })
}

function viewBoxOf(svg: string): string | null {
  return parse(svg).documentElement.getAttribute('viewBox')
}

function exportWith(
  project: Project,
  kinds: ElementKindRegistry | undefined,
  floorIds?: readonly string[],
): string {
  return new SvgPlanExporter(kinds).export(project, { floorIds }).content
}

function exportWithoutAnnotations(
  project: Project,
  kinds: ElementKindRegistry,
  floorIds: readonly string[],
): string {
  return new SvgPlanExporter(kinds).export(project, { floorIds, annotations: false }).content
}

function parse(svg: string): Document {
  return new DOMParser().parseFromString(svg, 'image/svg+xml')
}

function layerNames(svg: string): string[] {
  return Array.from(parse(svg).querySelectorAll('[data-layer]')).map(
    (group) => group.getAttribute('data-layer') ?? '',
  )
}

function shapesIn(svg: string, layer: string): Element[] {
  const group = parse(svg).querySelector(`[data-layer="${layer}"]`)
  return Array.from(group?.children ?? [])
}

function pointsOf(shape: Element | undefined): Point[] {
  const numbers = (shape?.getAttribute('points') ?? '').split(/[\s,]+/).map(Number)
  return Array.from({ length: numbers.length / 2 }, (_, index) => ({
    x: numbers[index * 2] ?? Number.NaN,
    y: numbers[index * 2 + 1] ?? Number.NaN,
  }))
}

/** The points relative to the first one, in SVG's downward y, so the frame does not matter. */
function relativeToFirst(points: readonly Point[], yIsUp: boolean): Point[] {
  const firstX = points[0]?.x ?? 0
  const firstY = points[0]?.y ?? 0
  return points.map((point) => ({
    x: point.x - firstX,
    y: yIsUp ? firstY - point.y : point.y - firstY,
  }))
}

function stackNodes(project: Project): readonly ChimneySceneNode[] {
  return nodesOf(deriveSceneGraph(project), chimneyKind)
}

describe('SVG export of the layer below the rooms', () => {
  it('draws a primitive below the rooms before the rooms', () => {
    const registry = createElementKindRegistry([markerKind('belowRooms', FIRST_FLOOR_ID)])

    const svg = exportWith(createTwoFloorProject(), registry, [FIRST_FLOOR_ID])

    expect(
      layerNames(svg).filter((name) => ['elements-below-rooms', 'rooms'].includes(name)),
    ).toEqual(['elements-below-rooms', 'rooms'])
    expect(shapesIn(svg, 'elements-below-rooms')[0]?.getAttribute('data-node-id')).toBe(
      MARKER_NODE_ID,
    )
  })
})

describe('SVG export of element primitives', () => {
  it('draws a stack crossing a floor as a filled polygon between the walls and the openings', () => {
    const project = houseWithStackAndHipRoof()
    const node = stackNodes(project).find((candidate) => candidate.floorId === FIRST_FLOOR_ID)

    const svg = exportWith(project, undefined, [FIRST_FLOOR_ID])
    const shapes = shapesIn(svg, 'elements-at-walls')

    expect(shapes).toHaveLength(1)
    expect(shapes[0]?.tagName).toBe('polygon')
    expect(shapes[0]?.getAttribute('fill')).toBe(WALL_POCHE)
    expect(shapes[0]?.getAttribute('stroke')).toBe(WALL_INK)
    expect(shapes[0]?.getAttribute('stroke-width')).toBe(ELEMENT_STROKE_WIDTH)
    expect(shapes[0]?.getAttribute('data-node-id')).toBe(node?.id)
    expect(relativeToFirst(pointsOf(shapes[0]), false)).toEqual(
      relativeToFirst(node?.corners ?? [], true),
    )
    expect(
      layerNames(svg).filter((name) => ['walls', 'elements-at-walls', 'openings'].includes(name)),
    ).toEqual(['walls', 'elements-at-walls', 'openings'])
    expect(layerNames(svg)).not.toContain('chimneys')
  })

  it('draws the roof lines after the openings and before the room labels, all dashed', () => {
    const project = houseWithStackAndHipRoof()
    const [roof] = nodesOf(deriveSceneGraph(project), roofKind)

    const svg = exportWith(project, undefined, [SECOND_FLOOR_ID])
    const names = layerNames(svg)
    const lines = shapesIn(svg, 'elements-above-walls')

    expect(names.indexOf('elements-above-walls')).toBeGreaterThan(names.indexOf('openings'))
    expect(names.indexOf('elements-above-walls')).toBeLessThan(names.indexOf('room-labels'))
    expect(lines.length).toBeGreaterThan(0)
    expect(lines).toHaveLength(roof?.lines.length ?? Number.NaN)
    for (const line of lines) {
      expect(line.tagName).toBe('polyline')
      expect(line.hasAttribute('stroke-dasharray')).toBe(true)
    }
  })

  it('strokes the eave lines with the wall ink and the ridge and hips with the light line', () => {
    const project = houseWithStackAndHipRoof()
    const [roof] = nodesOf(deriveSceneGraph(project), roofKind)

    const lines = shapesIn(
      exportWith(project, undefined, [SECOND_FLOOR_ID]),
      'elements-above-walls',
    )

    expect(new Set(roof?.lines.map((line) => line.kind))).toEqual(new Set(['eave', 'ridge', 'hip']))
    expect(lines.map((line) => line.getAttribute('stroke'))).toEqual(
      roof?.lines.map((line) => (EAVE_LIKE_LINES.has(line.kind) ? WALL_INK : LIGHT_LINE)),
    )
  })

  it('draws a primitive below the walls after the rooms and before the walls', () => {
    const registry = createElementKindRegistry([markerKind('belowWalls', FIRST_FLOOR_ID)])

    const svg = exportWith(createTwoFloorProject(), registry, [FIRST_FLOOR_ID])

    expect(shapesIn(svg, 'elements-below-walls')[0]?.getAttribute('data-node-id')).toBe(
      MARKER_NODE_ID,
    )
    expect(
      layerNames(svg).filter((name) => ['rooms', 'elements-below-walls', 'walls'].includes(name)),
    ).toEqual(['rooms', 'elements-below-walls', 'walls'])
  })

  it('draws an annotation primitive after the dimensions and leaves it out without annotations', () => {
    const registry = createElementKindRegistry([markerKind('annotation', FIRST_FLOOR_ID)])
    const project = createTwoFloorProject()

    const names = layerNames(exportWith(project, registry, [FIRST_FLOOR_ID]))
    const without = layerNames(exportWithoutAnnotations(project, registry, [FIRST_FLOOR_ID]))

    expect(names.indexOf('elements-annotation')).toBeGreaterThan(names.indexOf('dimensions'))
    expect(names.indexOf('dimensions')).toBeGreaterThanOrEqual(0)
    expect(without).not.toContain('elements-annotation')
  })

  it('draws the stack but no roof line for the floor below the roof', () => {
    const svg = exportWith(houseWithStackAndHipRoof(), undefined, [FIRST_FLOOR_ID])

    expect(shapesIn(svg, 'elements-at-walls')).toHaveLength(1)
    expect(layerNames(svg)).not.toContain('elements-above-walls')
  })

  it('draws both the stack and the roof lines for the floor under the roof', () => {
    const project = houseWithStackAndHipRoof()
    const [roof] = nodesOf(deriveSceneGraph(project), roofKind)

    const svg = exportWith(project, undefined, [SECOND_FLOOR_ID])

    expect(shapesIn(svg, 'elements-at-walls')).toHaveLength(1)
    expect(shapesIn(svg, 'elements-above-walls')).toHaveLength(roof?.lines.length ?? Number.NaN)
  })

  it('draws the primitives of each floor once when no floors are named', () => {
    const project = houseWithStackAndHipRoof()
    const [roof] = nodesOf(deriveSceneGraph(project), roofKind)

    const svg = exportWith(project, undefined)

    expect(stackNodes(project)).toHaveLength(2)
    expect(shapesIn(svg, 'elements-at-walls')).toHaveLength(2)
    expect(shapesIn(svg, 'elements-above-walls')).toHaveLength(roof?.lines.length ?? Number.NaN)
  })

  it('draws the primitive that a kind gives for a floor other than the floor of its node', () => {
    const registry = createElementKindRegistry([
      markerKind('atWalls', FIRST_FLOOR_ID, SECOND_FLOOR_ID),
    ])
    const project = createTwoFloorProject()

    const onSecond = shapesIn(exportWith(project, registry, [SECOND_FLOOR_ID]), 'elements-at-walls')
    const onFirst = layerNames(exportWith(project, registry, [FIRST_FLOOR_ID]))

    expect(onSecond.map((shape) => shape.getAttribute('data-node-id'))).toEqual([MARKER_NODE_ID])
    expect(onFirst).not.toContain('elements-at-walls')
  })

  it('exports the same text for a project with no element as with no kinds, and no element group', () => {
    const project = createTwoFloorProject()

    const svg = exportWith(project, undefined)

    expect(svg).toBe(exportWith(project, createElementKindRegistry([])))
    expect(layerNames(svg).filter((name) => name.startsWith('elements-'))).toEqual([])
  })

  it('draws the built-in kinds by default and only the registered kinds when given a registry', () => {
    const project = houseWithStackAndHipRoof()
    const registry = createElementKindRegistry([markerKind('atWalls', FIRST_FLOOR_ID)])

    const builtIn = shapesIn(exportWith(project, undefined, [FIRST_FLOOR_ID]), 'elements-at-walls')
    const custom = shapesIn(exportWith(project, registry, [FIRST_FLOOR_ID]), 'elements-at-walls')

    expect(builtIn.map((shape) => shape.getAttribute('data-node-id'))).toEqual([
      stackNodes(project).find((node) => node.floorId === FIRST_FLOOR_ID)?.id,
    ])
    expect(custom.map((shape) => shape.getAttribute('data-node-id'))).toEqual([MARKER_NODE_ID])
  })
})

describe('SVG export frame around element primitives', () => {
  it('frames the eaves of a roof that lie outside the walls of the floor it covers', () => {
    const svg = exportWith(houseWithStackAndHipRoof(), undefined, [SECOND_FLOOR_ID])
    const root = parse(svg).documentElement
    const height = Number(root.getAttribute('height'))
    const points = shapesIn(svg, 'elements-above-walls').flatMap(pointsOf)

    expect(points.length).toBeGreaterThan(0)
    expect(Math.min(...points.map((point) => point.x))).toBeCloseTo(DEFAULT_MARGIN_MM, 6)
    expect(Math.max(...points.map((point) => point.y))).toBeCloseTo(height - DEFAULT_MARGIN_MM, 6)
  })
})

describe('SVG export frame around annotation primitives', () => {
  const project = createTwoFloorProject()
  const floorIds = [FIRST_FLOOR_ID]

  it('leaves the frame alone for an annotation primitive that is not drawn', () => {
    const registry = createElementKindRegistry([farAnnotationKind()])
    const bare = createElementKindRegistry([])

    const withoutAnnotations = exportWithoutAnnotations(project, registry, floorIds)

    expect(viewBoxOf(withoutAnnotations)).toBe(
      viewBoxOf(exportWithoutAnnotations(project, bare, floorIds)),
    )
  })

  it('widens the frame to take in an annotation primitive that is drawn', () => {
    const registry = createElementKindRegistry([farAnnotationKind()])
    const bare = createElementKindRegistry([])

    const withAnnotations = exportWith(project, registry, floorIds)

    expect(viewBoxOf(withAnnotations)).not.toBe(viewBoxOf(exportWith(project, bare, floorIds)))
  })
})
