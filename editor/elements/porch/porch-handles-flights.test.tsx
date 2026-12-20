import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { PORCH_KIND_ID, type Point } from '../../../core'
import {
  edgeStartingAt,
  NOTCH_FAR_EDGE_HANDLE,
  NOTCH_FAR_EDGE_START,
  notchPorchOnTheWingWall,
  notchProjectWith,
} from './porch-handles-test-support'
import { porchHandleEditing } from './porch-handles'
import { mountSelectedPorch } from './porch-steps-test-support'
import { lShapedWalls } from '../roof/roof-tool-test-support'

afterEach(cleanup)

const WEST_START: Point = { x: 4100, y: 5000 }
const FAR_EDGE_100_OUT: Point = { x: NOTCH_FAR_EDGE_HANDLE.x, y: NOTCH_FAR_EDGE_HANDLE.y + 100 }

describe('resizing a porch whose open west side holds a flight and lies on the wing wall face', () => {
  it('keeps that side open, with its flight, when a drag of the far edge does not move it', () => {
    const porch = notchPorchOnTheWingWall()
    const command = porchHandleEditing.moveHandle(
      {
        project: notchProjectWith(porch),
        ref: { kind: PORCH_KIND_ID, id: porch.id },
        handleId: `edge:${edgeStartingAt(porch, NOTCH_FAR_EDGE_START).id}`,
      },
      FAR_EDGE_100_OUT,
    )

    const params = command?.params as { outline: typeof porch.outline; steps: typeof porch.steps }
    const west = edgeStartingAt(porch, WEST_START)
    expect(params.outline.find((edge) => edge.id === west.id)?.kind).toBe('open')
    expect(params.steps.map((flight) => flight.id)).toEqual(porch.steps.map((flight) => flight.id))
  })

  it('stores that side open with its flight after the far edge handle is dragged out 100 mm', () => {
    const porch = notchPorchOnTheWingWall()
    const mounted = mountSelectedPorch(porch, { walls: lShapedWalls() })
    const west = edgeStartingAt(porch, WEST_START)
    mounted.turnSnappingOff()

    mounted.pressDown(NOTCH_FAR_EDGE_HANDLE)
    mounted.dragTo(FAR_EDGE_100_OUT)
    mounted.release(FAR_EDGE_100_OUT)

    const stored = mounted.storedPorch()!
    expect(stored.outline.find((edge) => edge.id === west.id)?.kind).toBe('open')
    expect(stored.steps.filter((flight) => flight.edgeId === west.id)).toHaveLength(1)
  })
})
