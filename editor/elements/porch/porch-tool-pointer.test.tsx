import { describe, expect, it } from 'vitest'
import { elementKey, PORCH_KIND_ID, type Point, type Porch } from '../../../core'
import { axisRectangle, inMillimeters, roofCorners } from '../roof/roof-tool-plan-test-support'
import {
  armRoofTool,
  GROUND_FLOOR_ID,
  mountRoofTool,
  UPPER_FLOOR_ID,
} from '../roof/roof-tool-test-support'
import {
  armPorchTool,
  FRONT_FACE_MM,
  mountPorchTool,
  porchCorners,
} from './porch-tool-test-support'

const NEAR_MM = 50
const ROUNDING_MM = 1

// Presses near the front face land on it, so the porch stands against the wall.
const WEST_ON_FACE: Point = { x: 1000, y: FRONT_FACE_MM }
const NEAR_WEST_ON_FACE: Point = { x: 1000, y: FRONT_FACE_MM - NEAR_MM }
const EAST_OUT: Point = { x: 7000, y: -2500 }
// Not near any face, so it stays where it is pressed.
const EAST_OUT_SHIFTED: Point = { x: 7000, y: -2500 - NEAR_MM }
const OPEN_FIRST: Point = { x: 2000, y: -4000 }
const OPEN_SECOND: Point = { x: 5000, y: -6000 }

async function mountArmed(options?: Parameters<typeof mountPorchTool>[0]) {
  const mounted = mountPorchTool(options)
  await armPorchTool()
  return mounted
}

interface Pressable {
  readonly pressAt: (point: Point) => void
  readonly porches: () => readonly Porch[]
}

// The next two presses make a porch between exactly those two points, so no earlier press left a
// corner behind.
function expectNextTwoPressesToDrawThePorch({ pressAt, porches }: Pressable): void {
  pressAt(OPEN_FIRST)
  pressAt(OPEN_SECOND)
  expect(porches().map(porchCorners)).toEqual([axisRectangle(OPEN_FIRST, OPEN_SECOND)])
}

function edgeAfter(porch: Porch, index: number): Point {
  return porch.outline[(index + 1) % porch.outline.length]!.start
}

describe('two presses with the Porch tool against the front wall', () => {
  it('dispatch one add-porch command and draw the rectangle between the snapped corners', async () => {
    const { pressAt, porches, dispatched } = await mountArmed()

    pressAt(NEAR_WEST_ON_FACE)
    pressAt(EAST_OUT_SHIFTED)

    expect(dispatched().map((command) => command.type)).toEqual(['floor/add-porch'])
    expect(porches()).toHaveLength(1)
    expect(porchCorners(porches()[0]!)).toEqual(axisRectangle(WEST_ON_FACE, EAST_OUT_SHIFTED))
  })

  it('attach the edge on the wall face and leave the other three edges open', async () => {
    const { pressAt, porches } = await mountArmed()

    pressAt(NEAR_WEST_ON_FACE)
    pressAt(EAST_OUT)

    const porch = porches()[0]!
    expect(porch.outline.map((edge) => edge.kind).sort()).toEqual([
      'attached',
      'open',
      'open',
      'open',
    ])
    const attached = porch.outline.findIndex((edge) => edge.kind === 'attached')
    const ends = [porch.outline[attached]!.start, edgeAfter(porch, attached)]
    for (const end of ends) expect(Math.abs(end.y - FRONT_FACE_MM)).toBeLessThan(ROUNDING_MM)
    expect(inMillimeters(ends).map(({ x }) => x)).toEqual([1000, 7000])
  })

  it('leave the new porch as the selection', async () => {
    const { pressAt, porches, selection } = await mountArmed()

    pressAt(NEAR_WEST_ON_FACE)
    pressAt(EAST_OUT)

    const key = elementKey({ kind: PORCH_KIND_ID, id: porches()[0]!.id })
    expect([...selection.getSelectedIds()]).toEqual([key])
  })

  it('are one undo step', async () => {
    const { pressAt, porches, session } = await mountArmed()
    pressAt(NEAR_WEST_ON_FACE)
    pressAt(EAST_OUT)
    expect(porches()).toHaveLength(1)

    session.undo()

    expect(porches()).toEqual([])
    expect(session.canUndo()).toBe(false)
  })
})

describe('the rectangle of a porch in progress', () => {
  it('follows the pointer from the first corner on the wall face', async () => {
    const { pressAt, moveTo, outlineCorners } = await mountArmed()
    pressAt(NEAR_WEST_ON_FACE)

    moveTo(OPEN_FIRST)
    expect(inMillimeters(outlineCorners() ?? [])).toEqual(axisRectangle(WEST_ON_FACE, OPEN_FIRST))

    moveTo(EAST_OUT)
    expect(inMillimeters(outlineCorners() ?? [])).toEqual(axisRectangle(WEST_ON_FACE, EAST_OUT))
  })
})

describe('presses with the Porch tool that place no porch', () => {
  it('with no active floor add nothing and leave no corner behind', async () => {
    const mounted = await mountArmed({ activeFloorId: null })

    mounted.pressAt(OPEN_FIRST)
    mounted.pressAt(OPEN_SECOND)

    expect(mounted.porches()).toEqual([])
    expect(mounted.dispatched()).toEqual([])
    mounted.changeActiveFloor(GROUND_FLOOR_ID)
    expectNextTwoPressesToDrawThePorch(mounted)
  })

  it('on a changed active floor start again, because the first corner is dropped', async () => {
    const mounted = await mountArmed({ upperFloor: true })
    mounted.pressAt(OPEN_FIRST)

    mounted.changeActiveFloor(UPPER_FLOOR_ID)
    mounted.changeActiveFloor(GROUND_FLOOR_ID)
    mounted.moveTo(OPEN_SECOND)

    expect(mounted.outlineCorners()).toBeNull()
    expectNextTwoPressesToDrawThePorch(mounted)
  })

  it('that start a pan with the space bar held set no corner', async () => {
    const mounted = await mountArmed()

    mounted.holdSpace()
    mounted.pressAt(OPEN_FIRST)
    mounted.releaseSpace()
    mounted.moveTo(OPEN_SECOND)

    expect(mounted.outlineCorners()).toBeNull()
    expectNextTwoPressesToDrawThePorch(mounted)
  })
})

describe('two presses with the Roof tool, which shares the rectangle hook with the Porch tool', () => {
  it('add a roof with the pressed corners', async () => {
    const { pressAt, roofs } = mountRoofTool()
    await armRoofTool()

    pressAt(OPEN_FIRST)
    pressAt(OPEN_SECOND)

    expect(roofs().map(roofCorners)).toEqual([axisRectangle(OPEN_FIRST, OPEN_SECOND)])
  })
})
