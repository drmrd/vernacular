import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { ActiveFloorProvider, EditorSessionProvider, createActiveFloorStore } from '../../bridge'
import {
  linePath,
  pathEnd,
  pathStart,
  colorFromHex,
  createEmptyProject,
  createFloor,
  createWall,
  solidTreatment,
} from '../../core'
import type { OpeningSceneNode, Point, WallSceneNode } from '../../core'
import { createEditorSession } from '../../session/testing'
import { ZoomControl } from '../shell/zoom-control'
import { drawEndpointHandles, drawPlan } from './draw-plan'
import { recordingContext } from './draw-plan-test-fixtures'
import type { DrawableOpening } from './draw-opening'
import type { SurfacePaintLayer } from './draw-surface-paint'
import { fillsOf, ring, sorted, strokesOf } from './face-strip-test-support'
import { computeFitViewport, planContentPoints } from './fit'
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

/** The plan of one wall with its surface paint, and a doorway in it where one is given. */
function paintedPlan(
  surfacePaint: Partial<SurfacePaintLayer>,
  { wall = SLOPED, openings = [] as DrawableOpening[] } = {},
) {
  const recorder = recordingContext()
  drawPlan(recorder.ctx, {
    walls: [wall],
    openings,
    viewport: VIEWPORT,
    width: 800,
    height: 600,
    selectedIds: new Set(),
    surfacePaint: { treatmentForFace: () => undefined, activeSurface: null, ...surfacePaint },
  })
  return recorder
}

const stripsIn = (recorder: ReturnType<typeof recordingContext>) =>
  sorted(fillsOf(recorder, SAGE_HEX, VIEWPORT))

/** The lines stroked in the accent color, in plan millimeters. */
const accentLinesIn = (recorder: ReturnType<typeof recordingContext>) =>
  strokesOf(recorder, ACCENT_HEX, VIEWPORT).map((line) =>
    line.map(({ x, y }) => ({ x: rounded(x), y: rounded(y) })),
  )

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
const DRAWABLE_DOORWAY: DrawableOpening = {
  node: DOORWAY,
  symbol: 'cased-opening',
  double: false,
  selected: false,
}

describe('surface paint on a sloped wall', () => {
  // The strips reach 4.25 px from the faces, which is 53.125 mm at this scale.
  it('fills a strip square to the wall beside each painted face', () => {
    expect(stripsIn(paintedPlan({ treatmentForFace: paintEveryFace }))).toEqual(
      sorted([
        ring([60, 230], [3060, 4230], [3017.5, 4261.875], [17.5, 261.875]),
        ring([140, 170], [3140, 4170], [3182.5, 4138.125], [182.5, 138.125]),
      ]),
    )
  })

  it('cuts the strips at the jambs measured along the slope', () => {
    const recorder = paintedPlan(
      { treatmentForFace: paintEveryFace },
      { openings: [DRAWABLE_DOORWAY] },
    )

    expect(stripsIn(recorder)).toEqual(
      sorted([
        ring([60, 230], [1260, 1830], [1217.5, 1861.875], [17.5, 261.875]),
        ring([1860, 2630], [3060, 4230], [3017.5, 4261.875], [1817.5, 2661.875]),
        ring([140, 170], [1340, 1770], [1382.5, 1738.125], [182.5, 138.125]),
        ring([1940, 2570], [3140, 4170], [3182.5, 4138.125], [1982.5, 2538.125]),
      ]),
    )
  })

  it('strokes the active-surface accent from the wall start to its end', () => {
    const recorder = paintedPlan({
      activeSurface: { kind: 'wall-face', wallId: 'a', side: 'left' },
    })

    expect(accentLinesIn(recorder)).toEqual([[pathStart(SLOPED.path), pathEnd(SLOPED.path)]])
  })
})

describe('surface paint on a zero-length wall', () => {
  it('paints no face strip', () => {
    const recorder = paintedPlan({ treatmentForFace: paintEveryFace }, { wall: POINT_WALL })

    expect(stripsIn(recorder)).toEqual([])
  })

  it('strokes the active-surface accent as a zero-length line at the wall point', () => {
    const recorder = paintedPlan(
      { activeSurface: { kind: 'wall-face', wallId: 'a', side: 'left' } },
      { wall: POINT_WALL },
    )

    expect(accentLinesIn(recorder)).toEqual([
      [pathStart(POINT_WALL.path), pathStart(POINT_WALL.path)],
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
