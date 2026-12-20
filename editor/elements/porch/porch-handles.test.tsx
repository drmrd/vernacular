import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { nodesOf, porchKind, type Point, type Porch } from '../../../core'
import { lShapedWalls } from '../roof/roof-tool-test-support'
import {
  CORNERS_3000_DEEP,
  edgeStartingAt,
  FAR_EDGE_600_OUT,
  FAR_EDGE_HANDLE,
  FAR_EDGE_PAST_THE_WALL,
  NOTCH_WEST_HANDLE,
  notchPorch,
  sortedCorners,
  WING_FACE_X_MM,
} from './porch-handles-test-support'
import { mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

function copied(porch: Porch | undefined): Porch {
  return structuredClone(porch!)
}

function dragFarEdgeTo(mounted: ReturnType<typeof mountSelectedPorch>, ...points: Point[]): void {
  mounted.turnSnappingOff()
  mounted.pressDown(FAR_EDGE_HANDLE)
  for (const point of points) mounted.dragTo(point)
  mounted.release(points.at(-1)!)
}

describe('dragging the far edge handle of the selected front porch away from the wall', () => {
  it('makes the porch 3000 deep, still against the wall and as wide as before', () => {
    const mounted = mountSelectedPorch()

    dragFarEdgeTo(mounted, FAR_EDGE_600_OUT)

    expect(sortedCorners(mounted.storedPorch()!)).toEqual(CORNERS_3000_DEEP)
    expect(
      mounted
        .storedPorch()!
        .outline.map((edge) => edge.kind)
        .sort(),
    ).toEqual(['attached', 'open', 'open', 'open'])
  })

  it('is one undo step however many moves the drag has', () => {
    const mounted = mountSelectedPorch()
    const before = copied(mounted.storedPorch())

    dragFarEdgeTo(mounted, { x: 4000, y: -2800 }, { x: 4000, y: -2900 }, FAR_EDGE_600_OUT)
    expect(sortedCorners(mounted.storedPorch()!)).toEqual(CORNERS_3000_DEEP)
    act(() => void mounted.session.undo())

    expect(mounted.storedPorch()).toEqual(before)
    expect(mounted.session.canUndo()).toBe(false)
  })

  it('keeps the flight on that edge, which is the edge that moved', () => {
    const mounted = mountSelectedPorch()
    const farEdgeId = frontPorchFarEdgeId(mounted.porch)

    dragFarEdgeTo(mounted, FAR_EDGE_600_OUT)

    const stored = mounted.storedPorch()!
    expect(stored.steps.map((flight) => flight.edgeId)).toEqual([farEdgeId])
    expect(Math.round(stored.outline.find((edge) => edge.id === farEdgeId)!.start.y)).toBe(-3100)
    expect(sortedCorners(stored)).toEqual(CORNERS_3000_DEEP)
  })

  it('leaves the last good outline when the drag would turn the rectangle inside out', () => {
    const mounted = mountSelectedPorch()

    dragFarEdgeTo(mounted, FAR_EDGE_600_OUT, FAR_EDGE_PAST_THE_WALL)

    expect(sortedCorners(mounted.storedPorch()!)).toEqual(CORNERS_3000_DEEP)
  })

  it('moves the porch in the 3D scene with it', () => {
    const mounted = mountSelectedPorch()
    const areaOf = () => nodesOf(mounted.session.getSceneGraph(), porchKind)[0]!.area
    const before = areaOf()

    dragFarEdgeTo(mounted, FAR_EDGE_600_OUT)

    expect(areaOf() / before).toBeCloseTo(3000 / 2400, 3)
  })
})

describe('dragging the west edge handle of a porch in the notch of an L-shaped story', () => {
  function mountNotch() {
    return mountSelectedPorch(notchPorch(), { walls: lShapedWalls() })
  }

  it('attaches the edge to the face of the wing wall and drops the flight that stood on it', () => {
    const mounted = mountNotch()
    const west = edgeStartingAt(mounted.porch, { x: 4600, y: 5000 })
    const farFlight = mounted.porch.steps.find((flight) => flight.edgeId !== west.id)!
    mounted.turnSnappingOff()

    mounted.pressDown(NOTCH_WEST_HANDLE)
    mounted.dragTo({ x: WING_FACE_X_MM, y: NOTCH_WEST_HANDLE.y })
    mounted.release({ x: WING_FACE_X_MM, y: NOTCH_WEST_HANDLE.y })

    const stored = mounted.storedPorch()!
    expect(stored.outline.find((edge) => edge.id === west.id)?.kind).toBe('attached')
    expect(stored.steps.map((flight) => flight.id)).toEqual([farFlight.id])
  })

  it('snaps the handle to that face from within the snap tolerance', () => {
    const mounted = mountNotch()
    const west = edgeStartingAt(mounted.porch, { x: 4600, y: 5000 })
    const near = { x: WING_FACE_X_MM + mounted.snapRadiusMm() / 2, y: NOTCH_WEST_HANDLE.y }

    mounted.pressDown(NOTCH_WEST_HANDLE)
    mounted.dragTo(near)
    mounted.release(near)

    const start = mounted.storedPorch()!.outline.find((edge) => edge.id === west.id)!.start
    expect(start.x).toBeCloseTo(WING_FACE_X_MM, 3)
  })

  it('is one undo step that takes the flight back too', () => {
    const mounted = mountNotch()
    const before = copied(mounted.storedPorch())
    mounted.turnSnappingOff()

    mounted.pressDown(NOTCH_WEST_HANDLE)
    mounted.dragTo({ x: 4400, y: NOTCH_WEST_HANDLE.y })
    mounted.dragTo({ x: WING_FACE_X_MM, y: NOTCH_WEST_HANDLE.y })
    mounted.release({ x: WING_FACE_X_MM, y: NOTCH_WEST_HANDLE.y })
    expect(mounted.storedPorch()!.steps).toHaveLength(before.steps.length - 1)
    act(() => void mounted.session.undo())

    expect(mounted.storedPorch()).toEqual(before)
    expect(mounted.session.canUndo()).toBe(false)
  })
})

function frontPorchFarEdgeId(porch: Porch): string {
  return edgeStartingAt(porch, { x: 1000, y: -2500 }).id
}
