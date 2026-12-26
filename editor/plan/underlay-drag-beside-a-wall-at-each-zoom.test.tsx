import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createEmptyProject,
  createFloor,
  createUnderlay,
  createWall,
  DEFAULT_WALL_THICKNESS_MM,
  type Point,
} from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { CATCH_DISTANCE_PX } from './catch-distance'
import { GROUND, mountDragPlan } from './plan-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const ALONG_WALL_MM = 20_000
const DRAG_PX = 40
const IMAGE_OFFSET: Point = { x: 0, y: 10_000 }

/** An image of 60 m by 20 m with one wall traced through its middle, the image selected. */
function mountTracedImage(scale: number) {
  const project = createEmptyProject({
    name: 'Shed',
    period: 'modern',
    units: 'metric',
    appVersion: '0.0.0',
  })
  const image = { scope: 'project', contentHash: 'sha256-sketch' } as const
  const sketch = {
    ...createUnderlay({ image, width: 6000, height: 2000 }),
    id: 'sketch',
    placement: { offset: IMAGE_OFFSET, millimetersPerPixel: 10, rotation: 0 },
  }
  const wall = createWall({ x: 0, y: 0 }, { x: 60_000, y: 0 }, { id: 'wall-a' })
  const floor = createFloor('Ground', { id: GROUND, walls: [wall] })
  project.floors = [{ ...floor, underlays: [sketch] }]
  const plan = mountDragPlan('wall', { project })
  act(() => plan.selection.select(elementRefOf('underlay:sketch')))
  plan.zoomTo(scale)
  return plan
}

/** Where the image stands after a drag that starts `distance` mm beside the centerline of the wall. */
function imageAfterDragFrom(distance: number, scale: number): Point {
  const plan = mountTracedImage(scale)
  const from = { x: ALONG_WALL_MM, y: -distance }
  plan.drag(from, { x: from.x, y: from.y - DRAG_PX / scale })
  return plan.project().floors[0]!.underlays[0]!.placement.offset
}

describe.each([0.02, 0.08, 1])('a drag of a selected image at a scale of %s', (scale) => {
  it('leaves the image in place from a point where a click selects the wall', () => {
    const caught = (CATCH_DISTANCE_PX - 2) / scale

    expect(imageAfterDragFrom(caught, scale)).toEqual(IMAGE_OFFSET)
  })

  it('moves the image from a point just beyond the reach of the wall', () => {
    const beyond = Math.max(CATCH_DISTANCE_PX / scale, DEFAULT_WALL_THICKNESS_MM / 2) + 2 / scale

    const { x, y } = imageAfterDragFrom(beyond, scale)

    expect(x).toBeCloseTo(IMAGE_OFFSET.x)
    expect(y).toBeCloseTo(IMAGE_OFFSET.y - DRAG_PX / scale)
  })
})
