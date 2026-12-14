import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { ActiveFloorProvider, EditorSessionProvider, createActiveFloorStore } from '../../bridge'
import {
  linePath,
  pathEnd,
  pathStart,
  DEFAULT_METRIC_PREFERENCES,
  WALL_KIND_ID,
  colorFromHex,
  createEmptyProject,
  createFloor,
  createWall,
  formatAdaptiveLength,
  solidTreatment,
} from '../../core'
import type { OpeningSceneNode, Point, WallSceneNode } from '../../core'
import { createEditorSession } from '../../session/testing'
import { BUILTIN_ELEMENT_EDITORS } from '../elements/builtin-editors'
import { ZoomControl } from '../shell/zoom-control'
import { drawEndpointHandles, drawPlan } from './draw-plan'
import { recordingContext } from './draw-plan-test-fixtures'
import { drawSurfacePaint, type SurfacePaintLayer } from './draw-surface-paint'
import { computeFitViewport, planContentPoints } from './fit'
import { ownAnchor } from './overlay-anchor'
import { DEFAULT_PLAN_PALETTE } from './plan-palette'
import { DEFAULT_PLAN_SCALE, worldToScreen, type Viewport } from './viewport'
import { ViewportProvider, useViewport, type ViewportValue } from './viewport-context'
import { sceneNode } from '../../core/scene/scene-node-test-support'

afterEach(cleanup)

const VIEWPORT: Viewport = { scale: DEFAULT_PLAN_SCALE, offset: { x: 17, y: 23 } }
const SAGE_HEX = '#9aa583'
const ACCENT_HEX = '#b5894a'
const DECIMALS = 6

// A 3-4-5 slope: 5000 mm long, direction (0.6, 0.8).
const SLOPED: WallSceneNode = sceneNode<WallSceneNode>({
  id: 'wall:a',
  kind: 'wall',
  floorId: 'g',
  path: linePath({ x: 100, y: 200 }, { x: 3100, y: 4200 }),
  thickness: 100,
})
const POINT_WALL: WallSceneNode = {
  ...SLOPED,
  path: linePath(pathStart(SLOPED.path), pathStart(SLOPED.path)),
}

type Segment = [Point, Point]

function rounded(value: number): number {
  return Number(value.toFixed(DECIMALS))
}

function screenSegment([from, to]: Segment): number[] {
  const a = worldToScreen(from, VIEWPORT)
  const b = worldToScreen(to, VIEWPORT)
  return [a.x, a.y, b.x, b.y].map(rounded)
}

function strokesIn(recorder: ReturnType<typeof recordingContext>, style: string): number[][] {
  return recorder.segments
    .filter((segment) => segment.style === style)
    .map((segment) => [...segment.from, ...segment.to].map(rounded))
}

function paintStrokes(overrides: Partial<SurfacePaintLayer>, style: string): number[][] {
  const recorder = recordingContext()
  drawSurfacePaint(recorder.ctx, {
    walls: [SLOPED],
    treatmentForFace: () => undefined,
    activeSurface: null,
    viewport: VIEWPORT,
    ...overrides,
  })
  return strokesIn(recorder, style)
}

const paintEveryFace = () => solidTreatment(colorFromHex(SAGE_HEX), 'matte')

// Clears 1000 mm in the middle of the sloped wall, from 2000 mm to 3000 mm along it.
const DOORWAY: OpeningSceneNode = sceneNode<OpeningSceneNode>({
  id: 'opening:a',
  kind: 'opening',
  floorId: 'g',
  type: 'cased-opening',
  center: { x: 1600, y: 2200 },
  along: { x: 0.6, y: 0.8 },
  normal: { x: -0.8, y: 0.6 },
  width: 1000,
  height: 2032,
  sillHeight: 0,
  hostThickness: 100,
  orientation: { hinge: 'start', facing: 'positive' },
  hostWallId: 'a',
})

describe('surface paint on a sloped wall', () => {
  it('offsets each painted face band square to the wall by half its thickness', () => {
    expect(paintStrokes({ treatmentForFace: paintEveryFace }, SAGE_HEX)).toEqual([
      screenSegment([
        { x: 60, y: 230 },
        { x: 3060, y: 4230 },
      ]),
      screenSegment([
        { x: 140, y: 170 },
        { x: 3140, y: 4170 },
      ]),
    ])
  })

  it('cuts the face bands at the jambs measured along the slope', () => {
    const layer = { treatmentForFace: paintEveryFace, openings: [DOORWAY] }

    expect(paintStrokes(layer, SAGE_HEX)).toEqual([
      screenSegment([
        { x: 60, y: 230 },
        { x: 1260, y: 1830 },
      ]),
      screenSegment([
        { x: 1860, y: 2630 },
        { x: 3060, y: 4230 },
      ]),
      screenSegment([
        { x: 140, y: 170 },
        { x: 1340, y: 1770 },
      ]),
      screenSegment([
        { x: 1940, y: 2570 },
        { x: 3140, y: 4170 },
      ]),
    ])
  })

  it('strokes the active-surface accent from the wall start to its end', () => {
    const layer: Partial<SurfacePaintLayer> = {
      activeSurface: { kind: 'wall-face', wallId: 'a', side: 'left' },
    }

    expect(paintStrokes(layer, ACCENT_HEX)).toEqual([
      screenSegment([pathStart(SLOPED.path), pathEnd(SLOPED.path)]),
    ])
  })
})

describe('surface paint on a zero-length wall', () => {
  it('paints no face band', () => {
    const layer = { walls: [POINT_WALL], treatmentForFace: paintEveryFace }

    expect(paintStrokes(layer, SAGE_HEX)).toEqual([])
  })

  it('strokes the active-surface accent as a zero-length line at the wall point', () => {
    const layer: Partial<SurfacePaintLayer> = {
      walls: [POINT_WALL],
      activeSurface: { kind: 'wall-face', wallId: 'a', side: 'left' },
    }

    expect(paintStrokes(layer, ACCENT_HEX)).toEqual([
      screenSegment([pathStart(POINT_WALL.path), pathStart(POINT_WALL.path)]),
    ])
  })
})

describe.each([
  ['sloped', SLOPED],
  ['zero-length', POINT_WALL],
])('plan drawing of a %s wall', (_shape, wall) => {
  const options = {
    walls: [wall],
    viewport: VIEWPORT,
    width: 800,
    height: 600,
    selectedIds: new Set<string>(),
  }

  it('strokes the hover highlight from the wall start to its end', () => {
    const recorder = recordingContext()

    drawPlan(recorder.ctx, { ...options, hoveredId: wall.id })

    expect(strokesIn(recorder, DEFAULT_PLAN_PALETTE.hover)).toEqual([
      screenSegment([pathStart(wall.path), pathEnd(wall.path)]),
    ])
  })

  it('paints the start handle and then the end handle', () => {
    const recorder = recordingContext()

    drawEndpointHandles(recorder.ctx, wall, options)

    expect(recorder.arcs.map(({ x, y }) => ({ x, y }))).toEqual([
      worldToScreen(pathStart(wall.path), VIEWPORT),
      worldToScreen(pathEnd(wall.path), VIEWPORT),
    ])
  })
})

describe('wall overlay entry', () => {
  it.each([
    { shape: 'sloped', wall: SLOPED, anchor: { x: 1600, y: 2200 }, length: 5000 },
    { shape: 'zero-length', wall: POINT_WALL, anchor: { x: 100, y: 200 }, length: 0 },
  ])('anchors a $shape wall midway and reads its length', ({ wall, anchor, length }) => {
    expect(ownAnchor(wall)).toEqual(anchor)
    const measure = BUILTIN_ELEMENT_EDITORS.editor(WALL_KIND_ID)?.measure
    expect(measure?.(wall, DEFAULT_METRIC_PREFERENCES)).toBe(
      `, ${formatAdaptiveLength(length, DEFAULT_METRIC_PREFERENCES)}`,
    )
  })
})

describe('planContentPoints', () => {
  it('lists the start and end of each sloped and zero-length wall in order', () => {
    expect(planContentPoints([SLOPED, POINT_WALL], [])).toEqual([
      pathStart(SLOPED.path),
      pathEnd(SLOPED.path),
      pathStart(POINT_WALL.path),
      pathEnd(POINT_WALL.path),
    ])
  })
})

const STAGE = { width: 1000, height: 400 }

async function fittedViewport(start: Point, end: Point): Promise<Viewport> {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: 'ground', walls: [createWall(start, end)] })]
  let latest: ViewportValue | undefined
  function Probe() {
    latest = useViewport()
    return null
  }
  render(
    <EditorSessionProvider session={createEditorSession(project)}>
      <ActiveFloorProvider store={createActiveFloorStore('ground')}>
        <ViewportProvider>
          <Probe />
          <ZoomControl />
        </ViewportProvider>
      </ActiveFloorProvider>
    </EditorSessionProvider>,
  )
  act(() => latest!.reportStageSize(STAGE))
  await userEvent.setup().click(screen.getByRole('button', { name: 'Fit to content' }))
  return latest!.viewport
}

describe('fit to content', () => {
  it('fits the box spanned by a sloped wall that runs down and to the left', async () => {
    const viewport = await fittedViewport({ x: 3100, y: 4200 }, { x: 100, y: 200 })

    expect(viewport).toEqual(
      computeFitViewport({ min: pathStart(SLOPED.path), max: pathEnd(SLOPED.path) }, STAGE),
    )
  })

  it('fits the single point of a zero-length wall', async () => {
    const viewport = await fittedViewport(pathStart(POINT_WALL.path), pathEnd(POINT_WALL.path))

    expect(viewport).toEqual(
      computeFitViewport(
        { min: pathStart(POINT_WALL.path), max: pathStart(POINT_WALL.path) },
        STAGE,
      ),
    )
  })
})
