import { cleanup, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { linePath, type Point } from '../../core'
import { drawPlan } from './draw-plan'
import { recordingContext, sampleWall } from './draw-plan-test-fixtures'
import { DEFAULT_PLAN_PALETTE } from './plan-palette'
import { announcementRegion, mountPlan, point, press } from './plan-view-wall-test-support'
import { worldToScreen } from './viewport'

const PARTIAL = 'Part of this wall was already there.'
const FULL = 'This wall was already there.'

function segment(from: number, to: number, y = 0) {
  return { start: point(from, y), end: point(to, y) }
}

function expectExposedGuides(): void {
  const span = segment(0, 4000)
  const wall = { ...sampleWall, path: linePath(span.start, span.end) }
  const viewport = { scale: 0.1, offset: { x: 150, y: 200 } }
  const cases = [
    { stroke: segment(-1000, 5000), exposed: [segment(-1000, 0), segment(4000, 5000)] },
    { stroke: segment(1000, 3000), exposed: [] },
    { stroke: segment(-1000, 5000, 1000), exposed: [segment(-1000, 5000, 1000)] },
  ]
  const screenPoint = (at: Point): [number, number] => {
    const { x, y } = worldToScreen(at, viewport)
    return [x, y]
  }

  for (const { stroke, exposed } of cases) {
    const recorder = recordingContext()
    drawPlan(recorder.ctx, {
      walls: [wall],
      viewport,
      width: 800,
      height: 600,
      selectedIds: new Set(),
      preview: stroke,
    })
    const guides = recorder.segments.filter((line) => line.style === DEFAULT_PLAN_PALETTE.preview)
    expect
      .soft(guides.map(({ from, to }) => ({ from, to })))
      .toEqual(
        exposed.map(({ start, end }) => ({ from: screenPoint(start), to: screenPoint(end) })),
      )
    if (stroke.start.y !== span.start.y) {
      const [x, y] = screenPoint(stroke.start)
      expect.soft(recorder.arcs).toEqual([expect.objectContaining({ x, y })])
    }
  }
}

function expectNote(note: string, input: string): void {
  const status = announcementRegion()
  expect.soft(status.textContent, input).toBe(note)
  const notices = screen
    .queryAllByText(note, { exact: true })
    .filter((node) => !status.contains(node))
  expect.soft(notices, input).toHaveLength(1)
  const [notice] = notices
  if (notice !== undefined) expect.soft(notice, input).toBeVisible()
}

function expectNoOverlapNotice(): void {
  expect.soft(screen.queryAllByText(PARTIAL, { exact: true })).toHaveLength(0)
  expect.soft(screen.queryAllByText(FULL, { exact: true })).toHaveLength(0)
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it('shows the exposed parts of a wall draw and reports the overlap for either input', () => {
  expectExposedGuides()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)

  const pointer = mountPlan()
  pointer.clickAt(150)
  pointer.clickAt(0)
  expectNote(FULL, 'pointer')
  pointer.clickAt(450)
  expect.soft(pointer.lastWallEnd()?.x).toBeGreaterThan(150)
  expect.soft(pointer.lastWallEnd()?.y).toBeCloseTo(0, 6)
  expectNote(PARTIAL, 'pointer')
  pointer.changeFloor()
  expectNoOverlapNotice()
  pointer.unmount()

  const keyboard = mountPlan()
  press('Enter')
  press('ArrowRight')
  press('Enter')
  expectNote(FULL, 'keyboard')
  press('ArrowRight')
  press('ArrowRight')
  press('Enter')
  expect.soft(keyboard.lastWallEnd()?.x).toBeGreaterThan(150)
  expectNote(PARTIAL, 'keyboard')
  press('ArrowRight')
  press('Enter')
  expectNoOverlapNotice()
  expect.soft(announcementRegion()).toHaveTextContent('Wall vertex dropped')
})
