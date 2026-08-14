import { describe, expect, it } from 'vitest'
import {
  DEFAULT_METRIC_PREFERENCES,
  type Point,
  type RoomSceneNode,
  type WallSceneNode,
} from '../../core'
import { dragReadout } from './drag-readout'
import { drawPlan, type DrawPlanOptions, type PlanDrawingContext } from './draw-plan'
import { DEFAULT_PLAN_SCALE } from './viewport'

/*
 * Phase-1 feasibility spike for the Arris migration epic (#500), issue #502: does
 * the live length-and-angle readout update every frame during a wall-endpoint drag
 * on a large plan without dropping the 60fps (16.7ms) frame budget?
 *
 * This is throwaway measurement code per docs/plans/2026-07-08-arris-migration.md
 * (Phase 1 spikes run outside the red-green-blue cycle) and is not wired into the
 * shipped app. It exercises the REAL production functions that already run on every
 * pointermove during a wall drag (see editor/plan/use-wall-editing.ts,
 * useDragMoveHandler -> setPreview -> usePlanRedraw's effect -> drawPlan, and
 * useWallEditing's direct `dragReadout(preview.start, preview.end, preferences)`
 * call), against a synthetic large plan, entirely headlessly (drawPlan's
 * PlanDrawingContext is a hand-rolled interface, not the DOM CanvasRenderingContext2D,
 * so it runs in Node with no browser).
 *
 * What this measures: the JS-side cost of recomputing the readout text and issuing
 * every draw call for a full-plan redraw (the actual architecture redraws the WHOLE
 * canvas on every preview change, not just the dragged wall; see usePlanRedraw's
 * effect body, which is unconditional inside the effect regardless of which
 * dependency changed).
 *
 * What this does NOT measure: real browser canvas rasterization/compositing time
 * (the PlanDrawingContext here is a no-op stub, not a live 2D canvas context), input
 * event dispatch latency, or React's render/commit overhead around setPreview. See
 * the spike report for why the headless number is still strong evidence and what a
 * real-browser follow-up would add.
 */

// The floor-plan corpus (resources/floor-plans/) is a set of scanned historic
// building plans (images), not digitized wall data, so there is no committed
// wall-count ground truth to read off. This grid is sized to land solidly in the
// "hundreds of walls" range the issue asks for, at the large end of what a
// multi-room historic building's single floor might plausibly need: a 10x15 grid
// of 4.0m x 3.5m rooms yields 150 rooms and 325 walls on one floor.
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

/** A PlanDrawingContext that does nothing: isolates drawPlan's own JS execution cost. */
function noopContext(): PlanDrawingContext {
  return {
    lineWidth: 0,
    lineCap: 'butt',
    strokeStyle: '',
    fillStyle: '',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    clearRect: () => {},
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    arc: () => {},
    closePath: () => {},
    stroke: () => {},
    fill: () => {},
    fillText: () => {},
    fillRect: () => {},
    drawImage: () => {},
    save: () => {},
    restore: () => {},
    translate: () => {},
    rotate: () => {},
  }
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

// 60fps frame budget (spec sections 10 and 11; the plan's Spike 2 pass bar).
const FRAME_BUDGET_MS = 1000 / 60

const WARMUP_FRAMES = 30
const MEASURED_FRAMES = 300

/** A drag path sweeping across the whole plan diagonally, so the preview segment's length and angle change every frame like a real drag gesture. */
function dragPath(frameCount: number, planWidth: number, planHeight: number): Point[] {
  const points: Point[] = []
  for (let i = 0; i < frameCount; i += 1) {
    const t = i / (frameCount - 1)
    points.push({ x: t * planWidth, y: t * planHeight })
  }
  return points
}

describe('Spike 2 (issue #502): live length/angle readout on a large plan', () => {
  it('reports drag-frame timing stats for a 325-wall, 150-room plan', () => {
    const { walls, rooms } = buildLargePlan()
    expect(walls).toHaveLength(325)
    expect(rooms).toHaveLength(150)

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

    const ctx = noopContext()
    const frameTimes: number[] = []
    const readoutOnlyTimes: number[] = []

    for (let i = 0; i < path.length; i += 1) {
      const to = path[i]
      if (to === undefined) continue

      const readoutStart = performance.now()
      const readout = dragReadout(anchor, to, DEFAULT_METRIC_PREFERENCES)
      const readoutEnd = performance.now()

      const frameStart = performance.now()
      drawPlan(ctx, { ...baseOptions, preview: { start: anchor, end: to } })
      const frameEnd = performance.now()

      // readout is computed above purely to be timed and to mirror the real call
      // site; drawPlan does not need its formatted text, only the preview points.
      void readout

      if (i >= WARMUP_FRAMES) {
        readoutOnlyTimes.push(readoutEnd - readoutStart)
        frameTimes.push(frameEnd - frameStart)
      }
    }

    const frameStats = statsOf(frameTimes)
    const readoutStats = statsOf(readoutOnlyTimes)

    // eslint-disable-next-line no-console -- the spike's evidence is this printed report, not a fixture file
    console.log(
      [
        '',
        '=== Spike 2 (#502): large-plan live-readout drag frame timing ===',
        `plan: ${walls.length} walls, ${rooms.length} rooms`,
        `frames measured: ${frameTimes.length} (after ${WARMUP_FRAMES} warmup frames)`,
        `frame budget: ${FRAME_BUDGET_MS.toFixed(2)}ms (60fps)`,
        '',
        'full redraw (drawPlan) per simulated pointermove, ms:',
        `  min=${frameStats.min.toFixed(3)} mean=${frameStats.mean.toFixed(3)} p50=${frameStats.p50.toFixed(3)} p95=${frameStats.p95.toFixed(3)} p99=${frameStats.p99.toFixed(3)} max=${frameStats.max.toFixed(3)}`,
        '',
        'readout math alone (dragReadout: segmentReadout + formatReadout), ms:',
        `  min=${readoutStats.min.toFixed(3)} mean=${readoutStats.mean.toFixed(3)} p50=${readoutStats.p50.toFixed(3)} p95=${readoutStats.p95.toFixed(3)} p99=${readoutStats.p99.toFixed(3)} max=${readoutStats.max.toFixed(3)}`,
        '',
      ].join('\n'),
    )

    // The pass bar (plan Spike 2): every frame's readout-plus-redraw work fits the
    // 16.7ms budget at the 95th percentile on the target hardware (the dev Mac).
    expect(frameStats.p95).toBeLessThan(FRAME_BUDGET_MS)
  })
})
