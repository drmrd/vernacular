import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { PORCH_KIND_ID, type Point, type Porch } from '../../../core'
import {
  flightPlace,
  flightPlaces,
  foldedBayPorch,
} from '../../../core/porch/porch-folded-bay-test-support'
import { exampleBuildingWalls } from '../../../core/porch/porch-inside-corner-samples-test-support'
import { createEditorSession } from '../../../session/testing'
import {
  edgeStartingAt,
  NOTCH_FAR_EDGE_HANDLE,
  NOTCH_FAR_EDGE_START,
  notchPorchOnTheWingWall,
  notchProjectWith,
  projectWithPorchAt,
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

const BAY_FRONT_FLAT: Point = { x: 4500, y: -2400 }
const EAST_FRONT_LEVEL_WITH_BAY: Point = { x: 8000, y: -4400 }
const WEST_FRONT_PLACE = flightPlace('west-front-steps', { x: 1500, y: -2400 })
const BAY_FRONT_PLACE = flightPlace('bay-front-steps', { x: 4500, y: -2400 })
const EAST_FRONT_PLACE = flightPlace('east-front-steps', { x: 8000, y: -2400 })

/** A session over the porch with the entry bay, after a drag of one of its edge handles. */
function dragBayEdge(porch: Porch, edgeId: string, point: Point) {
  const session = createEditorSession(projectWithPorchAt(porch, exampleBuildingWalls()))
  const ref = { kind: PORCH_KIND_ID, id: porch.id }
  const command = porchHandleEditing.moveHandle(
    { project: session.getProject(), ref, handleId: `edge:${edgeId}` },
    point,
  )
  expect(command).toBeDefined()
  session.dispatch(command!)
  const storedPorch = (): Porch => session.getProject().floors[0]!.porches![0]!
  return { session, storedPorch }
}

describe('a drag that folds the entry bay of a porch flat', () => {
  it('keeps the flights of the front in place on one edge when the bay front is dragged flat', () => {
    const porch = foldedBayPorch()

    const stored = dragBayEdge(porch, 'bay-front', BAY_FRONT_FLAT).storedPorch()

    expect(flightPlaces(stored)).toEqual([BAY_FRONT_PLACE, EAST_FRONT_PLACE, WEST_FRONT_PLACE])
    expect(new Set(stored.steps.map((flight) => flight.edgeId)).size).toBe(1)
    expect(stored.outline).toHaveLength(4)
  })

  it('brings back the bay and its four flights with one undo', () => {
    const porch = foldedBayPorch()
    const { session, storedPorch } = dragBayEdge(porch, 'bay-front', BAY_FRONT_FLAT)
    expect(storedPorch().steps).toHaveLength(3)

    session.undo()

    expect(storedPorch().outline).toEqual(porch.outline)
    expect(storedPorch().steps).toEqual(porch.steps)
  })

  it('keeps the flight of a front part dragged level with the bay front, on the merged edge', () => {
    const porch = foldedBayPorch()

    const stored = dragBayEdge(porch, 'east-front', EAST_FRONT_LEVEL_WITH_BAY).storedPorch()

    expect(flightPlaces(stored)).toEqual([
      flightPlace('bay-front-steps', { x: 4500, y: -4400 }),
      flightPlace('bay-west-steps', { x: 3000, y: -3400 }),
      flightPlace('east-front-steps', { x: 8000, y: -4400 }),
      WEST_FRONT_PLACE,
    ])
    expect(stored.outline).toHaveLength(6)
  })
})
