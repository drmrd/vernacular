import { describe, expect, it } from 'vitest'
import {
  DEFAULT_METRIC_PREFERENCES,
  type Point,
  type RoomSceneNode,
  type WallSceneNode,
} from '../../core'
import { dragReadout } from './drag-readout'
import { drawPlan, type DrawPlanOptions } from './draw-plan'
import { DEFAULT_PLAN_SCALE } from './viewport'

/*
 * Spike 2 (#502) browser corroboration. The headless benchmark
 * (live-readout-performance.spike.test.ts) measures drawPlan's JS-side cost
 * against a no-op PlanDrawingContext, which cannot capture real browser canvas
 * rasterization/compositing time. This variant runs in a real Chromium tab
 * (Vitest's browser-mode project, backed by @vitest/browser-playwright, already
 * wired in this repo for the storybook test project) and hands drawPlan a REAL
 * `<canvas>` 2D context, so the timing includes actual native rasterization on
 * this machine's real Chromium. Same plan, same drag path, same production
 * functions as the headless spike; only the canvas context is real instead of a
 * stub. Throwaway Phase-1 spike code, not wired into the shipped app.
 */

const GRID_ROWS = 10
const GRID_COLS = 15
const ROOM_WIDTH_MM = 4000
const ROOM_DEPTH_MM = 3500
const WALL_THICKNESS_MM = 114

function buildLargePlan(): { walls: WallSceneNode[]; rooms: RoomSceneNode[] } {
  const walls: WallSceneNode[] = []
  let wallSeq = 0
  for (let row = 0; row <= GRID_ROWS; row += 1) {
    for (let col = 0; col < GRID_COLS; col += 1) {
      const y = row * ROOM_DEPTH_MM
      const x0 = col * ROOM_WIDTH_MM
      walls.push({
        id: `wall:h-${wallSeq++}`,
        kind: 'wall',
        floorId: 'floor:spike',
        start: { x: x0, y },
        end: { x: x0 + ROOM_WIDTH_MM, y },
        thickness: WALL_THICKNESS_MM,
      })
    }
  }
  for (let col = 0; col <= GRID_COLS; col += 1) {
    for (let row = 0; row < GRID_ROWS; row += 1) {
      const x = col * ROOM_WIDTH_MM
      const y0 = row * ROOM_DEPTH_MM
      walls.push({
        id: `wall:v-${wallSeq++}`,
        kind: 'wall',
        floorId: 'floor:spike',
        start: { x, y: y0 },
        end: { x, y: y0 + ROOM_DEPTH_MM },
        thickness: WALL_THICKNESS_MM,
      })
    }
  }

  const rooms: RoomSceneNode[] = []
  let roomSeq = 0
  for (let row = 0; row < GRID_ROWS; row += 1) {
    for (let col = 0; col < GRID_COLS; col += 1) {
      const x0 = col * ROOM_WIDTH_MM
      const y0 = row * ROOM_DEPTH_MM
      const polygon: Point[] = [
        { x: x0, y: y0 },
        { x: x0 + ROOM_WIDTH_MM, y: y0 },
        { x: x0 + ROOM_WIDTH_MM, y: y0 + ROOM_DEPTH_MM },
        { x: x0, y: y0 + ROOM_DEPTH_MM },
      ]
      rooms.push({
        id: `room:${roomSeq++}`,
        kind: 'room',
        floorId: 'floor:spike',
        polygon,
        clearPolygon: polygon,
        area: ROOM_WIDTH_MM * ROOM_DEPTH_MM,
      })
    }
  }
  return { walls, rooms }
}

function percentile(sorted: number[], fraction: number): number {
  const index = Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))
  return sorted[index] ?? 0
}

interface Stats {
  min: number
  p50: number
  p95: number
  p99: number
  max: number
  mean: number
}

function statsOf(samples: number[]): Stats {
  const sorted = [...samples].sort((a, b) => a - b)
  const mean = samples.reduce((sum, value) => sum + value, 0) / samples.length
  return {
    min: sorted[0] ?? 0,
    p50: percentile(sorted, 0.5),
    p95: percentile(sorted, 0.95),
    p99: percentile(sorted, 0.99),
    max: sorted[sorted.length - 1] ?? 0,
    mean,
  }
}

const FRAME_BUDGET_MS = 1000 / 60
const WARMUP_FRAMES = 30
const MEASURED_FRAMES = 300

function dragPath(frameCount: number, planWidth: number, planHeight: number): Point[] {
  const points: Point[] = []
  for (let i = 0; i < frameCount; i += 1) {
    const t = i / (frameCount - 1)
    points.push({ x: t * planWidth, y: t * planHeight })
  }
  return points
}

describe('Spike 2 (issue #502), real-browser corroboration', () => {
  it('drawPlan against a real canvas 2D context stays under the frame budget', () => {
    const { walls, rooms } = buildLargePlan()

    const canvas = document.createElement('canvas')
    canvas.width = 800
    canvas.height = 600
    const ctx = canvas.getContext('2d')
    if (ctx === null) throw new Error('no 2d context available in this browser')

    const anchor: Point = { x: 0, y: 0 }
    const planWidth = GRID_COLS * ROOM_WIDTH_MM
    const planHeight = GRID_ROWS * ROOM_DEPTH_MM
    const path = dragPath(WARMUP_FRAMES + MEASURED_FRAMES, planWidth, planHeight)

    const baseOptions: Omit<DrawPlanOptions, 'preview'> = {
      walls,
      rooms,
      viewport: { scale: DEFAULT_PLAN_SCALE },
      width: 800,
      height: 600,
      selectedIds: new Set<string>(),
      grid: true,
      rulers: true,
      roomLabels: { preferences: DEFAULT_METRIC_PREFERENCES },
    }

    const frameTimes: number[] = []

    for (let i = 0; i < path.length; i += 1) {
      const to = path[i]
      if (to === undefined) continue
      dragReadout(anchor, to, DEFAULT_METRIC_PREFERENCES)

      const frameStart = performance.now()
      drawPlan(ctx, { ...baseOptions, preview: { start: anchor, end: to } })
      const frameEnd = performance.now()

      if (i >= WARMUP_FRAMES) {
        frameTimes.push(frameEnd - frameStart)
      }
    }

    const frameStats = statsOf(frameTimes)

    // eslint-disable-next-line no-console -- the spike's evidence is this printed report
    console.log(
      [
        '',
        '=== Spike 2 (#502) real-browser: large-plan drawPlan frame timing ===',
        `plan: ${walls.length} walls, ${rooms.length} rooms`,
        `frames measured: ${frameTimes.length} (after ${WARMUP_FRAMES} warmup frames)`,
        `frame budget: ${FRAME_BUDGET_MS.toFixed(2)}ms (60fps)`,
        `min=${frameStats.min.toFixed(3)} mean=${frameStats.mean.toFixed(3)} p50=${frameStats.p50.toFixed(3)} p95=${frameStats.p95.toFixed(3)} p99=${frameStats.p99.toFixed(3)} max=${frameStats.max.toFixed(3)}`,
        '',
      ].join('\n'),
    )

    expect(frameStats.p95).toBeLessThan(FRAME_BUDGET_MS)
  })
})
